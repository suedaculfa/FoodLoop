from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import delete, func, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.database import get_db_utc_now
from app.modules.admin.router import suspend_organization
from app.modules.auth.models import User
from app.modules.listings.models import FoodListing
from app.modules.listings.router import (
    cancel_listing,
    lock_listing,
    release_overdue_reservations,
)
from app.modules.organizations.models import Organization
from app.modules.reservations.models import Reservation
from app.modules.reservations.penalties import get_blocked_until
from app.modules.reservations.router import (
    cancel_reservation,
    complete_reservation,
    create_reservation,
    open_dispute,
    resolve_dispute,
)
from app.modules.reservations.schemas import (
    DisputeResolveRequest,
    ReservationCreateRequest,
)


@pytest.fixture(autouse=True)
def clean_reservation_tables(database_engine: Engine):
    with Session(database_engine) as db:
        db.execute(delete(Reservation))
        db.execute(delete(FoodListing))
        db.execute(delete(User))
        db.execute(delete(Organization))
        db.commit()
    yield


def create_org(db: Session, org_type: str) -> Organization:
    org = Organization(
        name=f"{org_type}-{uuid4().hex}",
        organization_type=org_type,
        verification_status="APPROVED",
        contact_email=f"{uuid4().hex}@example.com",
    )
    db.add(org)
    db.flush()
    return org


def create_user(db: Session, org: Organization, role: str) -> User:
    user = User(
        organization_id=org.organization_id,
        full_name=f"{role} User",
        email=f"{uuid4().hex}@example.com",
        password_hash="test-only",
        role=role,
        is_active=True,
    )
    db.add(user)
    db.flush()
    return user


def create_listing(
    db: Session,
    donor_org: Organization,
    donor_user: User,
    *,
    stock: int = 10,
    status: str = "OPEN",
    deadline: datetime | None = None,
) -> FoodListing:
    now = get_db_utc_now(db)
    listing = FoodListing(
        donor_organization_id=donor_org.organization_id,
        created_by_user_id=donor_user.user_id,
        title="Test listing",
        description="Test description",
        food_category="Prepared Food",
        portion_count=stock,
        pickup_location="Test location",
        pickup_deadline=deadline or (now + timedelta(hours=6)),
        status=status,
    )
    db.add(listing)
    db.flush()
    return listing


def test_concurrent_partial_reservations_never_exceed_stock(database_engine: Engine):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    now = datetime.now(timezone.utc).replace(microsecond=0)

    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        listing = create_listing(db, donor_org, donor_user, stock=10)
        db.commit()
        listing_id = listing.listing_id
        recipient_org_id = recipient_org.organization_id
        recipient_user_id = recipient_user.user_id

    def reserve(portions: int) -> Reservation | HTTPException:
        with test_sessions() as db:
            recipient_org_row = db.get(Organization, recipient_org_id)
            recipient_user_row = db.get(User, recipient_user_id)
            try:
                return create_reservation(
                    ReservationCreateRequest(
                        listing_id=listing_id,
                        reserved_portions=portions,
                        scheduled_pickup_at=now + timedelta(hours=2),
                    ),
                    db,
                    (recipient_user_row, recipient_org_row),
                )
            except HTTPException as error:
                db.rollback()
                return error

    with ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(reserve, [6, 6, 3]))

    successes = [result for result in results if isinstance(result, Reservation)]
    failures = [result for result in results if isinstance(result, HTTPException)]

    assert len(successes) >= 2
    assert len(failures) >= 1

    with test_sessions() as db:
        listing_row = db.get(FoodListing, listing_id)
        reserved = db.scalar(
            select(func.coalesce(func.sum(Reservation.reserved_portions), 0)).where(
                Reservation.listing_id == listing_id,
                Reservation.status == "RESERVED",
            )
        )
        completed = db.scalar(
            select(func.coalesce(func.sum(Reservation.reserved_portions), 0)).where(
                Reservation.listing_id == listing_id,
                Reservation.status == "COMPLETED",
            )
        )
        assert reserved + completed <= listing_row.portion_count
        assert reserved == sum(result.reserved_portions for result in successes)


def test_donor_cancellation_requires_no_active_reservations(database_engine: Engine):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        listing = create_listing(db, donor_org, donor_user, stock=5)
        db.flush()
        reservation = Reservation(
            listing_id=listing.listing_id,
            recipient_organization_id=recipient_org.organization_id,
            reserved_by_user_id=recipient_user.user_id,
            reserved_portions=2,
            scheduled_pickup_at=get_db_utc_now(db) + timedelta(hours=2),
            status="RESERVED",
            is_confirmed=False,
            reserved_at=get_db_utc_now(db),
        )
        db.add(reservation)
        db.commit()

        listing_id = listing.listing_id
        reservation_id = reservation.reservation_id
        donor_user_id = donor_user.user_id
        donor_org_id = donor_org.organization_id

    with test_sessions() as db:
        listing = db.get(FoodListing, listing_id)
        listing.status = "OPEN"
        db.commit()

        with pytest.raises(HTTPException) as error:
            cancel_listing(
                listing_id,
                db,
                (
                    db.get(User, donor_user_id),
                    db.get(Organization, donor_org_id),
                ),
            )
        assert error.value.status_code == 409

    with test_sessions() as db:
        assert db.get(FoodListing, listing_id).status == "OPEN"
        assert db.get(Reservation, reservation_id).status == "RESERVED"


def test_cancelled_listing_and_reservation_remain_terminal(database_engine: Engine):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        listing = create_listing(db, donor_org, donor_user, stock=5, status="CANCELLED")
        db.flush()
        reservation = Reservation(
            listing_id=listing.listing_id,
            recipient_organization_id=recipient_org.organization_id,
            reserved_by_user_id=recipient_user.user_id,
            reserved_portions=2,
            scheduled_pickup_at=get_db_utc_now(db) + timedelta(hours=2),
            status="CANCELLED",
            is_confirmed=False,
            reserved_at=get_db_utc_now(db),
        )
        db.add(reservation)
        db.commit()

        listing_id = listing.listing_id
        reservation_id = reservation.reservation_id

        with pytest.raises(HTTPException):
            cancel_listing(
                listing_id,
                db,
                (donor_user, donor_org),
            )
        try:
            cancel_reservation(
                reservation_id,
                db,
                (recipient_user, recipient_org),
            )
        except HTTPException:
            pass

        assert db.get(FoodListing, listing_id).status == "CANCELLED"
        assert db.get(Reservation, reservation_id).status == "CANCELLED"


def test_scheduled_pickup_no_show_at_exact_15_minutes(database_engine: Engine):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        listing = create_listing(db, donor_org, donor_user, stock=5)
        db.flush()
        now = get_db_utc_now(db)
        reservation = Reservation(
            listing_id=listing.listing_id,
            recipient_organization_id=recipient_org.organization_id,
            reserved_by_user_id=recipient_user.user_id,
            reserved_portions=2,
            scheduled_pickup_at=now - timedelta(minutes=15),
            status="RESERVED",
            is_confirmed=False,
            reserved_at=now - timedelta(hours=1),
        )
        db.add(reservation)
        db.flush()
        listing.status = "RESERVED"
        db.commit()

        released = release_overdue_reservations(db, now)
        assert released == 1
        assert db.get(Reservation, reservation.reservation_id).status == "NO_SHOW"
        assert db.get(FoodListing, listing.listing_id).status == "OPEN"


def test_completion_and_dispute_resolution(database_engine: Engine):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        listing = create_listing(db, donor_org, donor_user, stock=5)
        db.flush()
        now = get_db_utc_now(db)
        completed = Reservation(
            listing_id=listing.listing_id,
            recipient_organization_id=recipient_org.organization_id,
            reserved_by_user_id=recipient_user.user_id,
            reserved_portions=1,
            scheduled_pickup_at=now + timedelta(hours=1),
            status="RESERVED",
            is_confirmed=True,
            reserved_at=now,
        )
        reservation = Reservation(
            listing_id=listing.listing_id,
            recipient_organization_id=recipient_org.organization_id,
            reserved_by_user_id=recipient_user.user_id,
            reserved_portions=2,
            scheduled_pickup_at=now - timedelta(minutes=20),
            status="NO_SHOW",
            is_confirmed=False,
            reserved_at=now - timedelta(hours=1),
            no_show_at=now - timedelta(hours=1),
        )
        db.add_all([completed, reservation])
        db.commit()
        completed_id = completed.reservation_id
        reservation_id = reservation.reservation_id

        wrong_donor_org = create_org(db, "DONOR")
        wrong_donor_user = create_user(db, wrong_donor_org, "DONOR")
        db.commit()
        with pytest.raises(HTTPException) as unauthorized:
            complete_reservation(
                completed_id,
                db,
                (wrong_donor_user, wrong_donor_org),
            )
        assert unauthorized.value.status_code == 403

        completed_result = complete_reservation(
            completed_id,
            db,
            (donor_user, donor_org),
        )
        assert completed_result.status == "COMPLETED"
        assert db.get(FoodListing, listing.listing_id).status == "OPEN"

        opened = open_dispute(
            reservation_id,
            db,
            (recipient_user, recipient_org),
        )
        assert opened.dispute_status == "PENDING"

        accepted = resolve_dispute(
            reservation_id,
            DisputeResolveRequest(received=True),
            db,
            (donor_user, donor_org),
        )
        assert accepted.status == "COMPLETED"
        assert accepted.dispute_status == "ACCEPTED"

    with test_sessions() as db:
        donor_org = db.scalar(select(Organization).where(Organization.organization_type == "DONOR"))
        donor_user = db.scalar(select(User).where(User.organization_id == donor_org.organization_id))
        recipient_org = db.scalar(
            select(Organization).where(Organization.organization_type == "RECIPIENT")
        )
        recipient_user = db.scalar(
            select(User).where(User.organization_id == recipient_org.organization_id)
        )
        listing = db.scalar(select(FoodListing))
        rejected_ids = []
        for index in range(3):
            rejected = Reservation(
                listing_id=listing.listing_id,
                recipient_organization_id=recipient_org.organization_id,
                reserved_by_user_id=recipient_user.user_id,
                reserved_portions=1,
                scheduled_pickup_at=get_db_utc_now(db) - timedelta(minutes=20),
                status="NO_SHOW",
                is_confirmed=False,
                reserved_at=get_db_utc_now(db) - timedelta(hours=2),
                no_show_at=get_db_utc_now(db) - timedelta(hours=index + 1),
            )
            if index > 0:
                rejected.dispute_status = "REJECTED"
            db.add(rejected)
            db.flush()
            rejected_ids.append(rejected.reservation_id)
        db.commit()

        opened = open_dispute(rejected_ids[0], db, (recipient_user, recipient_org))
        assert opened.dispute_status == "PENDING"
        resolved = resolve_dispute(
            rejected_ids[0],
            DisputeResolveRequest(received=False),
            db,
            (donor_user, donor_org),
        )
        assert resolved.status == "NO_SHOW"
        assert resolved.dispute_status == "REJECTED"
        assert get_blocked_until(db, recipient_org.organization_id, get_db_utc_now(db)) is not None


def test_suspension_cancels_reservations_and_preserves_cancelled_listings(database_engine: Engine):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        admin = User(
            full_name="Admin",
            email=f"{uuid4().hex}@example.com",
            password_hash="test-only",
            role="ADMIN",
            is_active=True,
        )
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        db.add(admin)
        db.flush()

        open_listing = create_listing(db, donor_org, donor_user, stock=5)
        cancelled_listing = create_listing(db, donor_org, donor_user, stock=3, status="CANCELLED")
        db.flush()
        now = get_db_utc_now(db)
        reservation = Reservation(
            listing_id=open_listing.listing_id,
            recipient_organization_id=recipient_org.organization_id,
            reserved_by_user_id=recipient_user.user_id,
            reserved_portions=2,
            scheduled_pickup_at=now + timedelta(hours=2),
            status="RESERVED",
            is_confirmed=False,
            reserved_at=now,
        )
        db.add(reservation)
        db.commit()

        open_listing_id = open_listing.listing_id
        cancelled_listing_id = cancelled_listing.listing_id
        reservation_id = reservation.reservation_id

        result = suspend_organization(recipient_org.organization_id, db, admin)
        assert result.verification_status == "SUSPENDED"
        assert db.get(Reservation, reservation_id).status == "CANCELLED"
        assert db.get(FoodListing, open_listing_id).status == "OPEN"
        assert db.get(FoodListing, cancelled_listing_id).status == "CANCELLED"

        recipient_org.verification_status = "APPROVED"
        db.commit()

        suspend_organization(donor_org.organization_id, db, admin)
        assert db.get(FoodListing, open_listing_id).status == "CANCELLED"
