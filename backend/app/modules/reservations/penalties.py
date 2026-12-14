from datetime import datetime, timedelta

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.modules.reservations.models import Reservation

NO_SHOW_LIMIT = 3
WINDOW = timedelta(days=30)
BAN = timedelta(days=3)
DISPUTE_WINDOW = timedelta(hours=24)


def blocked_until_from(times: list[datetime], now: datetime) -> datetime | None:
    """30 gun icindeki 3. (ve sonraki) her no-show 3 gunluk engel baslatir."""
    times = sorted(times)
    until = None
    for i in range(NO_SHOW_LIMIT - 1, len(times)):
        if times[i] - times[i - NO_SHOW_LIMIT + 1] <= WINDOW:
            until = times[i] + BAN
    return until if until and until > now else None


def get_blocked_until(db: Session, organization_id: int, now: datetime) -> datetime | None:
    # Bekleyen (PENDING) itirazlar sayilmaz.
    stmt = select(Reservation.no_show_at).where(
        Reservation.recipient_organization_id == organization_id,
        Reservation.status == "NO_SHOW",
        Reservation.no_show_at >= now - WINDOW - BAN,
        or_(Reservation.dispute_status.is_(None), Reservation.dispute_status == "REJECTED"),
    )
    return blocked_until_from(list(db.scalars(stmt).all()), now)
