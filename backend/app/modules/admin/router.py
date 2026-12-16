from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db, get_db_utc_now
from app.modules.admin.schemas import OrganizationResponse, UserStatusResponse
from app.modules.auth.dependencies import require_admin
from app.modules.auth.models import User
from app.modules.listings.models import FoodListing
from app.modules.organizations.models import Organization
from app.modules.reservations.models import Reservation

router = APIRouter(prefix="/api/v1/admin", tags=["Admin"])


@router.get("/organizations", response_model=list[OrganizationResponse])
def list_organizations(
    org_status: Literal["PENDING", "APPROVED", "REJECTED", "SUSPENDED"] | None = Query(
        default=None, alias="status"
    ),
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    stmt = select(Organization).order_by(Organization.created_at.desc())
    if org_status:
        stmt = stmt.where(Organization.verification_status == org_status)
    return list(db.scalars(stmt).all())


@router.patch("/organizations/{organization_id}/approve", response_model=OrganizationResponse)
def approve_organization(
    organization_id: int,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    org = db.get(Organization, organization_id)
    if not org:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")

    if org.verification_status != "PENDING":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only PENDING organizations can be approved (current: {org.verification_status})",
        )

    org.verification_status = "APPROVED"
    org.reviewed_by_user_id = admin_user.user_id
    org.reviewed_at = get_db_utc_now(db)
    db.commit()
    db.refresh(org)
    return org


@router.patch("/organizations/{organization_id}/reject", response_model=OrganizationResponse)
def reject_organization(
    organization_id: int,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    org = db.get(Organization, organization_id)
    if not org:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")

    if org.verification_status != "PENDING":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only PENDING organizations can be rejected (current: {org.verification_status})",
        )

    org.verification_status = "REJECTED"
    org.reviewed_by_user_id = admin_user.user_id
    org.reviewed_at = get_db_utc_now(db)
    db.commit()
    db.refresh(org)
    return org


@router.patch("/organizations/{organization_id}/suspend", response_model=OrganizationResponse)
def suspend_organization(
    organization_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    org = db.get(Organization, organization_id)
    if not org:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")

    if org.verification_status != "APPROVED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only APPROVED organizations can be suspended (current: {org.verification_status})",
        )

    now_utc = get_db_utc_now(db)
    org.verification_status = "SUSPENDED"

    if org.organization_type == "DONOR":
        affected_listings = list(
            db.scalars(
                select(FoodListing).where(
                    FoodListing.donor_organization_id == org.organization_id,
                    FoodListing.status.in_(["OPEN", "RESERVED"]),
                )
            ).all()
        )
        listing_ids = [item.listing_id for item in affected_listings]
        for listing in affected_listings:
            listing.status = "CANCELLED"
            listing.updated_at = now_utc

        if listing_ids:
            active_reservations = list(
                db.scalars(
                    select(Reservation).where(
                        Reservation.listing_id.in_(listing_ids),
                        Reservation.status == "RESERVED",
                    )
                ).all()
            )
            for reservation in active_reservations:
                reservation.status = "CANCELLED"
                reservation.cancelled_at = now_utc

    elif org.organization_type == "RECIPIENT":
        active_reservations = list(
            db.scalars(
                select(Reservation).where(
                    Reservation.recipient_organization_id == org.organization_id,
                    Reservation.status == "RESERVED",
                )
            ).all()
        )
        affected_listing_ids = {reservation.listing_id for reservation in active_reservations}
        for reservation in active_reservations:
            reservation.status = "CANCELLED"
            reservation.cancelled_at = now_utc

        for listing_id in affected_listing_ids:
            listing = db.get(FoodListing, listing_id)
            if not listing or listing.status == "CANCELLED":
                continue

            completed_portions = (
                db.scalar(
                    select(func.coalesce(func.sum(Reservation.reserved_portions), 0)).where(
                        Reservation.listing_id == listing_id,
                        Reservation.status == "COMPLETED",
                    )
                )
                or 0
            )
            reserved_portions = (
                db.scalar(
                    select(func.coalesce(func.sum(Reservation.reserved_portions), 0)).where(
                        Reservation.listing_id == listing_id,
                        Reservation.status == "RESERVED",
                    )
                )
                or 0
            )
            available_portions = listing.portion_count - completed_portions - reserved_portions

            if completed_portions >= listing.portion_count:
                listing.status = "COMPLETED"
            elif available_portions > 0:
                listing.status = "OPEN" if listing.pickup_deadline > now_utc else "EXPIRED"
            elif reserved_portions > 0:
                listing.status = "RESERVED"
            else:
                listing.status = "EXPIRED"
            listing.updated_at = now_utc

    db.commit()
    db.refresh(org)
    return org


@router.patch("/organizations/{organization_id}/reinstate", response_model=OrganizationResponse)
def reinstate_organization(
    organization_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    org = db.get(Organization, organization_id)
    if not org:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")

    if org.verification_status != "SUSPENDED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only SUSPENDED organizations can be reinstated (current: {org.verification_status})",
        )

    org.verification_status = "APPROVED"
    db.commit()
    db.refresh(org)
    return org


@router.patch("/users/{user_id}/block", response_model=UserStatusResponse)
def block_user(
    user_id: int,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    if user_id == admin_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admin cannot block their own account",
        )

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.is_active = False
    db.commit()
    db.refresh(user)
    return user


@router.patch("/users/{user_id}/unblock", response_model=UserStatusResponse)
def unblock_user(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.is_active = True
    db.commit()
    db.refresh(user)
    return user