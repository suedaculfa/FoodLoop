from datetime import datetime, time, timedelta, timezone
from enum import Enum
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db, get_db_utc_now
from app.modules.auth.dependencies import (
    require_approved_donor,
    require_approved_recipient,
)
from app.modules.auth.models import User
from app.modules.listings.models import FoodListing
from app.modules.listings.router import (
    lock_listing,
    recalculate_listing_status,
    release_overdue_reservations,
)
from app.modules.organizations.models import Organization
from app.modules.reservations.models import Reservation
from app.modules.reservations.penalties import DISPUTE_WINDOW, get_blocked_until
from app.modules.reservations.schemas import (
    DisputeResolveRequest,
    PaginatedReservationsResponse,
    ReservationCreateRequest,
    ReservationResponse,
    ReservationUpdateRequest,
)

router = APIRouter(prefix="/api/v1/reservations", tags=["Reservations"])

DAILY_RESERVATION_LIMIT = 3
RESERVATION_LIMIT_TIMEZONE = ZoneInfo("Europe/Istanbul")


class ReservationStatusFilter(str, Enum):
    ALL = "ALL"
    RESERVED = "RESERVED"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"
    NO_SHOW = "NO_SHOW"


@router.post("", response_model=ReservationResponse, status_code=status.HTTP_201_CREATED)
def create_reservation(
    payload: ReservationCreateRequest,
    db: Session = Depends(get_db),
    recipient_ctx: tuple[User, Organization] = Depends(require_approved_recipient),
):
    current_user, recipient_org = recipient_ctx
    cleanup_now_utc = get_db_utc_now(db)
    release_overdue_reservations(db, cleanup_now_utc)

    # Serialize reservation creation for each Recipient across different listings.
    locked_recipient = db.scalar(
        select(Organization)
        .where(Organization.organization_id == recipient_org.organization_id)
        .with_hint(Organization, "WITH (UPDLOCK, ROWLOCK)", "mssql")
        .execution_options(populate_existing=True)
    )
    if locked_recipient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Recipient organization not found",
        )

    listing = lock_listing(db, payload.listing_id)
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

    now_utc = get_db_utc_now(db)
    blocked_until = get_blocked_until(db, recipient_org.organization_id, now_utc)
    if blocked_until:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "3 no-shows in 30 days. You can reserve again after "
                f"{blocked_until:%d.%m.%Y %H:%M} UTC"
            ),
        )

    if listing.donor_organization_id == recipient_org.organization_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Organizations cannot reserve their own listings",
        )

    existing_active_reservation = db.scalar(
        select(Reservation.reservation_id)
        .where(
            Reservation.listing_id == listing.listing_id,
            Reservation.recipient_organization_id == recipient_org.organization_id,
            Reservation.status == "RESERVED",
        )
        .limit(1)
    )
    if existing_active_reservation is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You already have an active reservation for this listing",
        )

    if listing.status != "OPEN" or listing.pickup_deadline <= now_utc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Listing is no longer available for reservation",
        )

    if payload.scheduled_pickup_at <= now_utc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Scheduled pickup time must be in the future",
        )

    if payload.scheduled_pickup_at > listing.pickup_deadline:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Scheduled pickup time cannot be later than the listing pickup deadline",
        )

    committed_portions = (
        db.scalar(
            select(func.coalesce(func.sum(Reservation.reserved_portions), 0)).where(
                Reservation.listing_id == listing.listing_id,
                Reservation.status.in_(["RESERVED", "COMPLETED"]),
            )
        )
        or 0
    )
    available_portions = listing.portion_count - committed_portions

    if payload.reserved_portions > available_portions:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only {available_portions} portion(s) remaining in stock",
        )

    local_day = now_utc.astimezone(RESERVATION_LIMIT_TIMEZONE).date()
    local_day_start = datetime.combine(
        local_day, time.min, tzinfo=RESERVATION_LIMIT_TIMEZONE
    )
    local_day_end = local_day_start + timedelta(days=1)
    reservations_today = db.scalar(
        select(func.count())
        .select_from(Reservation)
        .where(
            Reservation.recipient_organization_id == recipient_org.organization_id,
            Reservation.reserved_at >= local_day_start.astimezone(timezone.utc),
            Reservation.reserved_at < local_day_end.astimezone(timezone.utc),
        )
    ) or 0
    if reservations_today >= DAILY_RESERVATION_LIMIT:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"You have reached the daily limit of {DAILY_RESERVATION_LIMIT} reservations",
        )

    reservation = Reservation(
        listing_id=payload.listing_id,
        recipient_organization_id=recipient_org.organization_id,
        reserved_by_user_id=current_user.user_id,
        reserved_portions=payload.reserved_portions,
        scheduled_pickup_at=payload.scheduled_pickup_at,
        status="RESERVED",
        is_confirmed=False,
        confirmed_at=None,
        reserved_at=now_utc,
    )
    db.add(reservation)
    db.flush()

    recalculate_listing_status(db, listing, now_utc)
    db.commit()
    db.refresh(reservation)
    return reservation


@router.patch("/{reservation_id}", response_model=ReservationResponse)
def update_reservation(
    reservation_id: int,
    payload: ReservationUpdateRequest,
    db: Session = Depends(get_db),
    recipient_ctx: tuple[User, Organization] = Depends(require_approved_recipient),
):
    _, recipient_org = recipient_ctx
    now_utc = get_db_utc_now(db)
    release_overdue_reservations(db, now_utc)

    reservation = db.get(Reservation, reservation_id)
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found")

    if reservation.recipient_organization_id != recipient_org.organization_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update your own organization's reservations",
        )

    listing = lock_listing(db, reservation.listing_id)
    db.refresh(reservation)
    if reservation.status != "RESERVED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only RESERVED bookings can be edited (current: {reservation.status})",
        )

    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

    if listing.pickup_deadline <= now_utc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Listing pickup deadline has already passed",
        )

    if payload.scheduled_pickup_at is not None:
        if payload.scheduled_pickup_at <= now_utc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Scheduled pickup time must be in the future",
            )
        if payload.scheduled_pickup_at > listing.pickup_deadline:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Scheduled pickup time cannot be later than the listing pickup deadline",
            )
        reservation.scheduled_pickup_at = payload.scheduled_pickup_at

    other_committed = (
        db.scalar(
            select(func.coalesce(func.sum(Reservation.reserved_portions), 0)).where(
                Reservation.listing_id == listing.listing_id,
                Reservation.reservation_id != reservation.reservation_id,
                Reservation.status.in_(["RESERVED", "COMPLETED"]),
            )
        )
        or 0
    )
    max_allowed = listing.portion_count - other_committed
    if payload.reserved_portions > max_allowed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only {max_allowed} portion(s) can be allocated to this reservation",
        )

    portions_changed = payload.reserved_portions != reservation.reserved_portions
    reservation.reserved_portions = payload.reserved_portions
    if portions_changed:
        reservation.is_confirmed = False
        reservation.confirmed_at = None

    db.flush()
    recalculate_listing_status(db, listing, now_utc)
    db.commit()
    db.refresh(reservation)
    return reservation


@router.get("/me", response_model=PaginatedReservationsResponse)
def list_my_reservations(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    reservation_status: ReservationStatusFilter = Query(
        default=ReservationStatusFilter.ALL, alias="status"
    ),
    db: Session = Depends(get_db),
    recipient_ctx: tuple[User, Organization] = Depends(require_approved_recipient),
):
    _, recipient_org = recipient_ctx
    now_utc = get_db_utc_now(db)
    release_overdue_reservations(db, now_utc)

    base_filters = [Reservation.recipient_organization_id == recipient_org.organization_id]
    if reservation_status != ReservationStatusFilter.ALL:
        base_filters.append(Reservation.status == reservation_status.value)

    total_records = (
        db.scalar(select(func.count()).select_from(Reservation).where(*base_filters)) or 0
    )

    stmt = (
        select(Reservation)
        .where(*base_filters)
        .order_by(Reservation.reserved_at.desc(), Reservation.reservation_id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = list(db.scalars(stmt).all())

    return PaginatedReservationsResponse(
        data=items,
        page=page,
        page_size=page_size,
        total_records=total_records,
    )


@router.post("/{reservation_id}/confirm", response_model=ReservationResponse)
def confirm_reservation(
    reservation_id: int,
    db: Session = Depends(get_db),
    donor_ctx: tuple[User, Organization] = Depends(require_approved_donor),
):
    _, donor_org = donor_ctx
    now_utc = get_db_utc_now(db)
    release_overdue_reservations(db, now_utc)

    reservation = db.get(Reservation, reservation_id)
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found")

    listing = db.get(FoodListing, reservation.listing_id)
    if not listing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Associated listing not found",
        )

    if listing.donor_organization_id != donor_org.organization_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the donor organization of this listing can confirm reservations",
        )

    if reservation.status != "RESERVED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only RESERVED bookings can be confirmed (current: {reservation.status})",
        )

    reservation.is_confirmed = True
    reservation.confirmed_at = now_utc
    db.commit()
    db.refresh(reservation)
    return reservation


@router.post("/{reservation_id}/cancel", response_model=ReservationResponse)
def cancel_reservation(
    reservation_id: int,
    db: Session = Depends(get_db),
    recipient_ctx: tuple[User, Organization] = Depends(require_approved_recipient),
):
    _, recipient_org = recipient_ctx
    release_overdue_reservations(db, get_db_utc_now(db))
    reservation = db.get(Reservation, reservation_id)
    if not reservation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reservation not found",
        )

    if reservation.recipient_organization_id != recipient_org.organization_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only cancel your own organization's reservations",
        )

    listing = lock_listing(db, reservation.listing_id)
    db.refresh(reservation)

    if reservation.status != "RESERVED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only RESERVED bookings can be cancelled (current: {reservation.status})",
        )

    now_utc = get_db_utc_now(db)
    reservation.status = "CANCELLED"
    reservation.cancelled_at = now_utc

    if listing:
        db.flush()
        recalculate_listing_status(db, listing, now_utc)

    db.commit()
    db.refresh(reservation)
    return reservation


@router.post("/{reservation_id}/complete", response_model=ReservationResponse)
def complete_reservation(
    reservation_id: int,
    db: Session = Depends(get_db),
    donor_ctx: tuple[User, Organization] = Depends(require_approved_donor),
):
    _, donor_org = donor_ctx
    release_overdue_reservations(db, get_db_utc_now(db))
    reservation = db.get(Reservation, reservation_id)
    if not reservation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reservation not found",
        )

    listing = lock_listing(db, reservation.listing_id)
    db.refresh(reservation)
    if not listing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Associated listing not found",
        )

    if listing.donor_organization_id != donor_org.organization_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the donor organization of this listing can mark pickup completed",
        )

    if reservation.status != "RESERVED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only RESERVED bookings can be marked picked up (current: {reservation.status})",
        )

    now_utc = get_db_utc_now(db)
    reservation.status = "COMPLETED"
    reservation.completed_at = now_utc

    db.flush()
    recalculate_listing_status(db, listing, now_utc)

    db.commit()
    db.refresh(reservation)
    return reservation


@router.get("/me/penalty")
def my_penalty(
    db: Session = Depends(get_db),
    recipient_ctx: tuple[User, Organization] = Depends(require_approved_recipient),
):
    _, org = recipient_ctx
    now_utc = get_db_utc_now(db)
    release_overdue_reservations(db, now_utc)
    return {"blocked_until": get_blocked_until(db, org.organization_id, now_utc)}


@router.get("/disputes", response_model=list[ReservationResponse])
def list_pending_disputes(
    db: Session = Depends(get_db),
    donor_ctx: tuple[User, Organization] = Depends(require_approved_donor),
):
    _, org = donor_ctx
    stmt = (
        select(Reservation)
        .join(FoodListing, FoodListing.listing_id == Reservation.listing_id)
        .where(
            FoodListing.donor_organization_id == org.organization_id,
            Reservation.dispute_status == "PENDING",
        )
        .order_by(Reservation.disputed_at)
    )
    return list(db.scalars(stmt).all())


@router.post("/{reservation_id}/dispute", response_model=ReservationResponse)
def open_dispute(
    reservation_id: int,
    db: Session = Depends(get_db),
    recipient_ctx: tuple[User, Organization] = Depends(require_approved_recipient),
):
    _, org = recipient_ctx
    now_utc = get_db_utc_now(db)
    release_overdue_reservations(db, now_utc)

    reservation = db.get(Reservation, reservation_id)
    if not reservation or reservation.recipient_organization_id != org.organization_id:
        raise HTTPException(status_code=404, detail="Reservation not found")
    if reservation.status != "NO_SHOW" or reservation.dispute_status is not None:
        raise HTTPException(status_code=409, detail="This reservation cannot be disputed")
    if now_utc > reservation.no_show_at + DISPUTE_WINDOW:
        raise HTTPException(status_code=409, detail="The 24-hour dispute period has ended")

    reservation.dispute_status = "PENDING"
    reservation.disputed_at = now_utc
    db.commit()
    db.refresh(reservation)
    return reservation


@router.post("/{reservation_id}/dispute/resolve", response_model=ReservationResponse)
def resolve_dispute(
    reservation_id: int,
    payload: DisputeResolveRequest,
    db: Session = Depends(get_db),
    donor_ctx: tuple[User, Organization] = Depends(require_approved_donor),
):
    _, org = donor_ctx
    reservation = db.get(Reservation, reservation_id)
    if not reservation:
        raise HTTPException(status_code=404, detail="Reservation not found")

    listing = lock_listing(db, reservation.listing_id)
    if not listing or listing.donor_organization_id != org.organization_id:
        raise HTTPException(status_code=404, detail="Reservation not found")
    db.refresh(reservation)
    if reservation.dispute_status != "PENDING":
        raise HTTPException(status_code=409, detail="There is no pending dispute")

    now_utc = get_db_utc_now(db)
    if not payload.received:
        reservation.dispute_status = "REJECTED"
    else:
        committed = db.scalar(
            select(func.coalesce(func.sum(Reservation.reserved_portions), 0)).where(
                Reservation.listing_id == listing.listing_id,
                Reservation.status.in_(["RESERVED", "COMPLETED"]),
            )
        )
        if reservation.reserved_portions > listing.portion_count - committed:
            raise HTTPException(
                status_code=409,
                detail="These portions have already been reserved by someone else",
            )
        reservation.dispute_status = "ACCEPTED"
        reservation.status = "COMPLETED"
        reservation.completed_at = now_utc
        db.flush()
        recalculate_listing_status(db, listing, now_utc)

    db.commit()
    db.refresh(reservation)
    return reservation
