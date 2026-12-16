from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db, get_db_utc_now
from app.modules.auth.dependencies import (
    require_approved_donor,
    require_approved_org_user,
    require_approved_recipient,
)
from app.modules.auth.models import User
from app.modules.listings.models import FoodListing
from app.modules.listings.schemas import (
    ActiveReservationSummary,
    ListingCreateRequest,
    ListingResponse,
    ListingUpdateRequest,
    PaginatedListingsResponse,
)
from app.modules.organizations.models import Organization
from app.modules.reservations.models import Reservation

router = APIRouter(prefix="/api/v1/listings", tags=["Listings"])

NO_SHOW_GRACE_MINUTES = 15


def lock_listing(db: Session, listing_id: int) -> FoodListing | None:
    """Ilan satirini commit/rollback olana kadar kilitler (SQL Server)."""
    stmt = (
        select(FoodListing)
        .where(FoodListing.listing_id == listing_id)
        .with_hint(FoodListing, "WITH (UPDLOCK, ROWLOCK)", "mssql")
        .execution_options(populate_existing=True)
    )
    return db.scalar(stmt)


def recalculate_listing_status(db: Session, listing: FoodListing, now_utc) -> None:
    if listing.status == "CANCELLED":
        return

    completed_portions = (
        db.scalar(
            select(func.coalesce(func.sum(Reservation.reserved_portions), 0)).where(
                Reservation.listing_id == listing.listing_id,
                Reservation.status == "COMPLETED",
            )
        )
        or 0
    )
    reserved_portions = (
        db.scalar(
            select(func.coalesce(func.sum(Reservation.reserved_portions), 0)).where(
                Reservation.listing_id == listing.listing_id,
                Reservation.status == "RESERVED",
            )
        )
        or 0
    )

    if listing.status == "COMPLETED":
        if completed_portions != listing.portion_count or reserved_portions:
            raise RuntimeError(
                f"COMPLETED listing {listing.listing_id} has inconsistent reservation stock"
            )
        return

    available_portions = listing.portion_count - completed_portions - reserved_portions
    if completed_portions >= listing.portion_count:
        listing.status = "COMPLETED"
    elif available_portions <= 0 and reserved_portions > 0:
        listing.status = "RESERVED"
    elif listing.pickup_deadline <= now_utc:
        listing.status = "EXPIRED"
    else:
        listing.status = "OPEN"
    listing.updated_at = now_utc


def release_overdue_reservations(db: Session, now_utc) -> int:
    active_bookings = list(
        db.scalars(
            select(Reservation).where(Reservation.status == "RESERVED")
        ).all()
    )
    if not active_bookings:
        return 0

    listing_ids = {b.listing_id for b in active_bookings}
    listings_map = {
        l.listing_id: l
        for l in db.scalars(
            select(FoodListing).where(FoodListing.listing_id.in_(listing_ids))
        ).all()
    }

    for booking in active_bookings:
        listing = listings_map.get(booking.listing_id)
        if listing and listing.status in ("CANCELLED", "COMPLETED"):
            raise RuntimeError(
                f"{listing.status} listing {listing.listing_id} has active "
                f"RESERVED reservation {booking.reservation_id}"
            )

    released_count = 0
    affected_listing_ids: set[int] = set()

    for booking in active_bookings:
        listing = listings_map.get(booking.listing_id)
        if not listing:
            continue

        if booking.scheduled_pickup_at is not None:
            cutoff = booking.scheduled_pickup_at + timedelta(minutes=NO_SHOW_GRACE_MINUTES)
        else:
            cutoff = listing.pickup_deadline

        if now_utc >= cutoff:
            booking.status = "NO_SHOW"
            booking.no_show_at = now_utc
            released_count += 1
            affected_listing_ids.add(listing.listing_id)

    if released_count:
        db.flush()

    for lid in affected_listing_ids:
        listing = listings_map.get(lid)
        if listing:
            recalculate_listing_status(db, listing, now_utc)

    if released_count > 0:
        db.commit()

    return released_count


def enrich_listings_with_stock(
    db: Session, items: list[FoodListing], include_active_details: bool = False
) -> list[ListingResponse]:
    if not items:
        return []

    listing_ids = [item.listing_id for item in items]
    reservations = list(
        db.scalars(
            select(Reservation).where(
                Reservation.listing_id.in_(listing_ids),
                Reservation.status.in_(["RESERVED", "COMPLETED"]),
            )
        ).all()
    )

    reserved_sum: dict[int, int] = {lid: 0 for lid in listing_ids}
    completed_sum: dict[int, int] = {lid: 0 for lid in listing_ids}
    active_list_map: dict[int, list[ActiveReservationSummary]] = {lid: [] for lid in listing_ids}

    for r in reservations:
        if r.status == "COMPLETED":
            completed_sum[r.listing_id] += r.reserved_portions
        elif r.status == "RESERVED":
            reserved_sum[r.listing_id] += r.reserved_portions
            if include_active_details:
                active_list_map[r.listing_id].append(
                    ActiveReservationSummary(
                        reservation_id=r.reservation_id,
                        recipient_organization_id=r.recipient_organization_id,
                        reserved_portions=r.reserved_portions,
                        scheduled_pickup_at=r.scheduled_pickup_at,
                        reserved_at=r.reserved_at,
                    )
                )

    result: list[ListingResponse] = []
    for item in items:
        dto = ListingResponse.model_validate(item)
        comp = completed_sum[item.listing_id]
        resv = reserved_sum[item.listing_id]
        avail = max(0, item.portion_count - comp - resv)
        dto.completed_portions = comp
        dto.reserved_portions = resv
        dto.available_portions = avail
        if include_active_details:
            active_list_map[item.listing_id].sort(
                key=lambda x: x.scheduled_pickup_at or x.reserved_at
            )
            dto.active_reservations = active_list_map[item.listing_id]
        result.append(dto)

    return result


@router.post("", response_model=ListingResponse, status_code=status.HTTP_201_CREATED)
def create_listing(
    payload: ListingCreateRequest,
    db: Session = Depends(get_db),
    donor_ctx: tuple[User, Organization] = Depends(require_approved_donor),
):
    current_user, org = donor_ctx
    now_utc = get_db_utc_now(db)

    if payload.pickup_deadline <= now_utc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="pickup_deadline must be in the future (UTC)",
        )

    listing = FoodListing(
        donor_organization_id=org.organization_id,
        created_by_user_id=current_user.user_id,
        title=payload.title.strip(),
        description=payload.description.strip() if payload.description else None,
        food_category=payload.food_category.strip(),
        portion_count=payload.portion_count,
        pickup_location=payload.pickup_location.strip(),
        pickup_deadline=payload.pickup_deadline,
        status="OPEN",
    )
    db.add(listing)
    db.commit()
    db.refresh(listing)
    return enrich_listings_with_stock(db, [listing], include_active_details=True)[0]


@router.get("", response_model=PaginatedListingsResponse)
def list_active_listings(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    category: str | None = Query(default=None),
    location: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: tuple[User, Organization] = Depends(require_approved_recipient),
):
    now_utc = get_db_utc_now(db)
    release_overdue_reservations(db, now_utc)

    base_filters = [
        FoodListing.status == "OPEN",
        FoodListing.pickup_deadline > now_utc,
    ]
    if category:
        base_filters.append(FoodListing.food_category.ilike(f"%{category.strip()}%"))
    if location:
        base_filters.append(FoodListing.pickup_location.ilike(f"%{location.strip()}%"))

    total_records = db.scalar(select(func.count()).select_from(FoodListing).where(*base_filters)) or 0

    stmt = (
        select(FoodListing)
        .where(*base_filters)
        .order_by(FoodListing.pickup_deadline.asc(), FoodListing.listing_id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = list(db.scalars(stmt).all())
    enriched = enrich_listings_with_stock(db, items, include_active_details=False)

    return PaginatedListingsResponse(
        data=enriched,
        page=page,
        page_size=page_size,
        total_records=total_records,
    )


@router.get("/me", response_model=PaginatedListingsResponse)
def list_my_organization_listings(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    listing_status: Literal["OPEN", "RESERVED", "COMPLETED", "EXPIRED", "CANCELLED"] | None = Query(
        default=None, alias="status"
    ),
    db: Session = Depends(get_db),
    donor_ctx: tuple[User, Organization] = Depends(require_approved_donor),
):
    _, org = donor_ctx
    now_utc = get_db_utc_now(db)
    release_overdue_reservations(db, now_utc)

    base_filters = [FoodListing.donor_organization_id == org.organization_id]
    if listing_status:
        base_filters.append(FoodListing.status == listing_status)

    total_records = db.scalar(select(func.count()).select_from(FoodListing).where(*base_filters)) or 0

    stmt = (
        select(FoodListing)
        .where(*base_filters)
        .order_by(FoodListing.created_at.desc(), FoodListing.listing_id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = list(db.scalars(stmt).all())
    enriched = enrich_listings_with_stock(db, items, include_active_details=True)

    return PaginatedListingsResponse(
        data=enriched,
        page=page,
        page_size=page_size,
        total_records=total_records,
    )


@router.get("/{listing_id}", response_model=ListingResponse)
def get_listing_detail(
    listing_id: int,
    db: Session = Depends(get_db),
    user_ctx: tuple[User, Organization] = Depends(require_approved_org_user),
):
    current_user, org = user_ctx
    listing = db.get(FoodListing, listing_id)
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

    if current_user.role == "DONOR":
        if listing.donor_organization_id != org.organization_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only view your own organization's listings",
            )
        return enrich_listings_with_stock(db, [listing], include_active_details=True)[0]

    now_utc = get_db_utc_now(db)
    if listing.status == "OPEN" and listing.pickup_deadline > now_utc:
        return enrich_listings_with_stock(db, [listing], include_active_details=False)[0]

    has_reservation = db.scalar(
        select(Reservation.reservation_id).where(
            Reservation.listing_id == listing.listing_id,
            Reservation.recipient_organization_id == org.organization_id,
        )
    )
    if not has_reservation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing is not available",
        )

    return enrich_listings_with_stock(db, [listing], include_active_details=False)[0]


@router.patch("/{listing_id}", response_model=ListingResponse)
def update_listing(
    listing_id: int,
    payload: ListingUpdateRequest,
    db: Session = Depends(get_db),
    donor_ctx: tuple[User, Organization] = Depends(require_approved_donor),
):
    _, org = donor_ctx
    listing = lock_listing(db, listing_id)
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

    if listing.donor_organization_id != org.organization_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update your own organization's listings",
        )

    now_utc = get_db_utc_now(db)
    if listing.status != "OPEN" or listing.pickup_deadline <= now_utc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only OPEN listings before their pickup deadline can be updated",
        )

    update_data = payload.model_dump(exclude_unset=True)
    if "pickup_deadline" in update_data and update_data["pickup_deadline"] is not None:
        if update_data["pickup_deadline"] <= now_utc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="pickup_deadline must be in the future (UTC)",
            )

    if "portion_count" in update_data and update_data["portion_count"] is not None:
        committed_portions = (
            db.scalar(
                select(func.coalesce(func.sum(Reservation.reserved_portions), 0)).where(
                    Reservation.listing_id == listing_id,
                    Reservation.status.in_(["RESERVED", "COMPLETED"]),
                )
            )
            or 0
        )
        if update_data["portion_count"] < committed_portions:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"portion_count cannot be lower than already reserved/completed portions ({committed_portions})",
            )

    for field, value in update_data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(listing, field, value)

    listing.updated_at = now_utc
    db.commit()
    db.refresh(listing)
    return enrich_listings_with_stock(db, [listing], include_active_details=True)[0]


@router.delete("/{listing_id}", response_model=ListingResponse)
def cancel_listing(
    listing_id: int,
    db: Session = Depends(get_db),
    donor_ctx: tuple[User, Organization] = Depends(require_approved_donor),
):
    _, org = donor_ctx
    listing = lock_listing(db, listing_id)
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found")

    if listing.donor_organization_id != org.organization_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only cancel your own organization's listings",
        )

    now_utc = get_db_utc_now(db)
    if listing.status != "OPEN" or listing.pickup_deadline <= now_utc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only OPEN listings before their pickup deadline can be cancelled",
        )

    active_reservation_count = (
        db.scalar(
            select(func.count(Reservation.reservation_id)).where(
                Reservation.listing_id == listing_id,
                Reservation.status == "RESERVED",
            )
        )
        or 0
    )
    if active_reservation_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Listing cannot be cancelled while active reservations exist",
        )

    listing.status = "CANCELLED"
    listing.updated_at = now_utc
    db.commit()
    db.refresh(listing)
    return enrich_listings_with_stock(db, [listing], include_active_details=True)[0]