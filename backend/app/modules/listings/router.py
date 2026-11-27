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
    ListingCreateRequest,
    ListingResponse,
    ListingUpdateRequest,
    PaginatedListingsResponse,
)
from app.modules.organizations.models import Organization
from app.modules.reservations.models import Reservation

router = APIRouter(prefix="/api/v1/listings", tags=["Listings"])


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
    return listing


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

    return PaginatedListingsResponse(
        data=items,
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

    return PaginatedListingsResponse(
        data=items,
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
        return listing

    now_utc = get_db_utc_now(db)
    if listing.status == "OPEN" and listing.pickup_deadline > now_utc:
        return listing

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

    return listing


@router.patch("/{listing_id}", response_model=ListingResponse)
def update_listing(
    listing_id: int,
    payload: ListingUpdateRequest,
    db: Session = Depends(get_db),
    donor_ctx: tuple[User, Organization] = Depends(require_approved_donor),
):
    _, org = donor_ctx
    listing = db.get(FoodListing, listing_id)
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

    for field, value in update_data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(listing, field, value)

    listing.updated_at = now_utc
    db.commit()
    db.refresh(listing)
    return listing


@router.delete("/{listing_id}", response_model=ListingResponse)
def cancel_listing(
    listing_id: int,
    db: Session = Depends(get_db),
    donor_ctx: tuple[User, Organization] = Depends(require_approved_donor),
):
    _, org = donor_ctx
    listing = db.get(FoodListing, listing_id)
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

    listing.status = "CANCELLED"
    listing.updated_at = now_utc
    db.commit()
    db.refresh(listing)
    return listing