import asyncio
import logging

from sqlalchemy import update
from sqlalchemy.orm import Session

from app.core.database import SessionLocal, get_db_utc_now
from app.modules.listings.models import FoodListing
from app.modules.listings.router import release_overdue_reservations

logger = logging.getLogger(__name__)

SWEEP_INTERVAL_SECONDS = 60


def run_lifecycle_sweep(db: Session):
    """
    Geciken rezervasyonları (15 dk grace period) NO_SHOW yapıp stoğa iade eder
    ve teslim süresi geçmiş OPEN ilanları EXPIRED yapar.
    """
    now_utc = get_db_utc_now(db)
    no_show_count = release_overdue_reservations(db, now_utc)

    expire_listings_stmt = (
        update(FoodListing)
        .where(
            FoodListing.status == "OPEN",
            FoodListing.pickup_deadline <= now_utc,
        )
        .values(status="EXPIRED", updated_at=now_utc)
    )
    expired_listings_count = db.execute(expire_listings_stmt).rowcount or 0
    db.commit()

    return {
        "expired_listings": expired_listings_count,
        "no_show_reservations": no_show_count,
    }


async def periodic_lifecycle_worker(stop_event: asyncio.Event) -> None:
    """FastAPI ayakta olduğu sürece her 60 saniyede bir taramayı çalıştırır."""
    while not stop_event.is_set():
        try:
            with SessionLocal() as db:
                stats = run_lifecycle_sweep(db)
                if stats["expired_listings"] > 0 or stats["no_show_reservations"] > 0:
                    logger.info("Lifecycle sweep completed: %s", stats)
        except Exception:
            logger.exception("Error during lifecycle background sweep")

        try:
            await asyncio.wait_for(stop_event.wait(), timeout=SWEEP_INTERVAL_SECONDS)
        except TimeoutError:
            continue