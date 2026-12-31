from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier, Event
from uuid import uuid4

import pytest
from fastapi import HTTPException, status
from sqlalchemy.engine import URL
from sqlalchemy import func, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.database import get_db_utc_now
from app.modules.admin.router import suspend_organization
from app.modules.auth.models import User
from app.modules.listings.models import FoodListing
from app.modules.listings.router import (
    cancel_listing,
    recalculate_listing_status,
    release_overdue_reservations,
)
from app.modules.reservations import router as reservations_router
from app.modules.organizations.models import Organization
from app.modules.reservations.models import Reservation
from app.modules.reservations.penalties import get_blocked_until
from app.modules.reservations.router import (
    cancel_reservation,
    complete_reservation,
    create_reservation,
    open_dispute,
    resolve_dispute,
    update_reservation,
)
from app.modules.reservations.schemas import (
    DisputeResolveRequest,
    ReservationCreateRequest,
    ReservationUpdateRequest,
)
from conftest import _test_database_url, _validate_test_database_url


def test_configured_database_url_rejects_non_test_databases(monkeypatch):
    unsafe_url = URL.create(
        "mssql+pyodbc",
        username="sa",
        password="test-password",
        host="127.0.0.1",
        database="Production",
        query={"driver": "ODBC Driver 18 for SQL Server"},
    ).render_as_string(hide_password=False)
    monkeypatch.setenv("TEST_DATABASE_URL", unsafe_url)

    with pytest.raises(RuntimeError, match="dedicated FoodLoopTest"):
        _test_database_url()


@pytest.mark.parametrize("use_url", [False, True])
@pytest.mark.parametrize("approved_host", [None, "development.example:1433"])
def test_database_requires_explicit_matching_host_approval(
    monkeypatch, use_url, approved_host
):
    monkeypatch.delenv("TEST_DATABASE_URL", raising=False)
    monkeypatch.setenv("TEST_DATABASE_HOST", "test-only.example")
    monkeypatch.setenv("TEST_DATABASE_PORT", "1433")
    monkeypatch.setenv("TEST_DATABASE_PASSWORD", "test-only")
    if approved_host is None:
        monkeypatch.delenv("TEST_DATABASE_APPROVED_HOST", raising=False)
    else:
        monkeypatch.setenv("TEST_DATABASE_APPROVED_HOST", approved_host)
    if use_url:
        monkeypatch.setenv(
            "TEST_DATABASE_URL",
            URL.create(
                "mssql+pyodbc",
                host="test-only.example",
                port=1433,
                database="FoodLoopTest",
            ).render_as_string(),
        )
    with pytest.raises(RuntimeError, match="TEST_DATABASE_APPROVED_HOST"):
        _test_database_url()


@pytest.mark.parametrize(
    "query",
    [
        {"odbc_connect": "SERVER=production.example;DATABASE=Production"},
        {"Server": "production.example"},
        {"database": "Production"},
        {"driver": "ODBC Driver 18 for SQL Server};SERVER=production.example"},
        {"Encrypt": "yes;SERVER=production.example"},
    ],
)
def test_database_rejects_connection_overrides(monkeypatch, query):
    monkeypatch.setenv("TEST_DATABASE_APPROVED_HOST", "test-only.example:1433")
    monkeypatch.setenv(
        "TEST_DATABASE_URL",
        URL.create(
            "mssql+pyodbc",
            host="test-only.example",
            port=1433,
            database="FoodLoopTest",
            query={"driver": "ODBC Driver 18 for SQL Server", **query},
        ).render_as_string(),
    )
    with pytest.raises(RuntimeError):
        _test_database_url()


@pytest.mark.parametrize("use_url", [False, True])
def test_approved_host_keeps_generated_databases_isolated(monkeypatch, use_url):
    monkeypatch.delenv("TEST_DATABASE_URL", raising=False)
    monkeypatch.setenv("TEST_DATABASE_HOST", "test-only.example")
    monkeypatch.setenv("TEST_DATABASE_PORT", "1433")
    monkeypatch.setenv("TEST_DATABASE_PASSWORD", "test-only")
    monkeypatch.setenv("TEST_DATABASE_APPROVED_HOST", "test-only.example:1433")
    if use_url:
        monkeypatch.setenv(
            "TEST_DATABASE_URL",
            URL.create(
                "mssql+pyodbc",
                host="test-only.example",
                port=1433,
                database="FoodLoopTest_existing",
                query={"driver": "ODBC Driver 18 for SQL Server"},
            ).render_as_string(),
        )
    first = _test_database_url()
    second = _test_database_url()
    assert first.database != second.database
    assert first.database != "FoodLoopTest_existing"
    assert first.host == second.host == "test-only.example"
    assert first.port == second.port == 1433
    _validate_test_database_url(first)
    with pytest.raises(RuntimeError, match="isolated FoodLoopTest"):
        _validate_test_database_url(first.set(database="FoodLoopTest_existing"))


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

    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipients = []
        for _ in range(3):
            recipient_org = create_org(db, "RECIPIENT")
            recipients.append(
                (recipient_org, create_user(db, recipient_org, "RECIPIENT"))
            )
        listing = create_listing(db, donor_org, donor_user, stock=10)
        now = get_db_utc_now(db)
        db.commit()
        listing_id = listing.listing_id
        recipient_ids = [
            (recipient_org.organization_id, recipient_user.user_id)
            for recipient_org, recipient_user in recipients
        ]

    barrier = Barrier(3)

    def reserve(request: tuple[int, int, int]) -> tuple[int, int | None]:
        portions, recipient_org_id, recipient_user_id = request
        with test_sessions() as db:
            recipient_org_row = db.get(Organization, recipient_org_id)
            recipient_user_row = db.get(User, recipient_user_id)
            barrier.wait(timeout=10)
            try:
                reservation = create_reservation(
                    ReservationCreateRequest(
                        listing_id=listing_id,
                        reserved_portions=portions,
                        scheduled_pickup_at=now + timedelta(hours=2),
                    ),
                    db,
                    (recipient_user_row, recipient_org_row),
                )
                return status.HTTP_201_CREATED, reservation.reserved_portions
            except HTTPException as error:
                db.rollback()
                return error.status_code, None

    with ThreadPoolExecutor(max_workers=3) as pool:
        requests = [
            (portions, *recipient_ids[index])
            for index, portions in enumerate([6, 6, 3])
        ]
        results = list(pool.map(reserve, requests))

    successes = [portions for code, portions in results if code == status.HTTP_201_CREATED]
    failures = [code for code, _ in results if code != status.HTTP_201_CREATED]

    assert sorted(successes) == [3, 6]
    assert failures == [status.HTTP_409_CONFLICT]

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
        assert reserved == sum(successes)
        assert reserved == 9
        active_reservations = db.scalars(
            select(Reservation).where(
                Reservation.listing_id == listing_id,
                Reservation.status == "RESERVED",
            )
        ).all()
        for reservation in active_reservations:
            reservation.status = "CANCELLED"
        db.commit()


def test_recipient_can_have_only_one_active_reservation_per_listing(
    database_engine: Engine,
):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        listing = create_listing(db, donor_org, donor_user, stock=10)
        now = get_db_utc_now(db)
        db.commit()

        payload = ReservationCreateRequest(
            listing_id=listing.listing_id,
            reserved_portions=2,
            scheduled_pickup_at=now + timedelta(hours=2),
        )
        create_reservation(payload, db, (recipient_user, recipient_org))

        with pytest.raises(HTTPException) as error:
            create_reservation(payload, db, (recipient_user, recipient_org))
        assert error.value.status_code == status.HTTP_409_CONFLICT
        assert error.value.detail == "You already have an active reservation for this listing"
        db.rollback()

        existing = db.scalar(
            select(Reservation).where(
                Reservation.listing_id == listing.listing_id,
                Reservation.recipient_organization_id == recipient_org.organization_id,
            )
        )
        existing.status = "CANCELLED"
        db.commit()

        replacement = create_reservation(payload, db, (recipient_user, recipient_org))
        assert replacement.status == "RESERVED"


def test_daily_reservation_limit_uses_istanbul_midnight_and_all_statuses(
    database_engine: Engine, monkeypatch
):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    now = [datetime(2030, 1, 1, 20, 59, 59, tzinfo=timezone.utc)]
    monkeypatch.setattr(reservations_router, "get_db_utc_now", lambda _db: now[0])

    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        deadline = now[0] + timedelta(days=2)
        listings = [
            create_listing(db, donor_org, donor_user, deadline=deadline)
            for _ in range(5)
        ]
        db.flush()
        db.add_all(
            [
                Reservation(
                    listing_id=listings[0].listing_id,
                    recipient_organization_id=recipient_org.organization_id,
                    reserved_by_user_id=recipient_user.user_id,
                    reserved_portions=1,
                    status="COMPLETED",
                    reserved_at=datetime(2030, 1, 1, 20, 0, tzinfo=timezone.utc),
                ),
                Reservation(
                    listing_id=listings[1].listing_id,
                    recipient_organization_id=recipient_org.organization_id,
                    reserved_by_user_id=recipient_user.user_id,
                    reserved_portions=1,
                    status="CANCELLED",
                    reserved_at=datetime(2030, 1, 1, 20, 15, tzinfo=timezone.utc),
                ),
                Reservation(
                    listing_id=listings[2].listing_id,
                    recipient_organization_id=recipient_org.organization_id,
                    reserved_by_user_id=recipient_user.user_id,
                    reserved_portions=1,
                    status="NO_SHOW",
                    reserved_at=datetime(2029, 12, 31, 20, 30, tzinfo=timezone.utc),
                    no_show_at=datetime(2029, 12, 31, 20, 30, tzinfo=timezone.utc),
                ),
                Reservation(
                    listing_id=listings[3].listing_id,
                    recipient_organization_id=recipient_org.organization_id,
                    reserved_by_user_id=recipient_user.user_id,
                    reserved_portions=1,
                    status="COMPLETED",
                    reserved_at=datetime(2029, 12, 31, 20, 0, tzinfo=timezone.utc),
                ),
            ]
        )
        db.commit()

        def reserve(listing_index: int):
            return create_reservation(
                ReservationCreateRequest(
                    listing_id=listings[listing_index].listing_id,
                    reserved_portions=1,
                    scheduled_pickup_at=now[0] + timedelta(hours=2),
                ),
                db,
                (recipient_user, recipient_org),
            )

        third_today = reserve(4)
        assert third_today.status == "RESERVED"
        with pytest.raises(HTTPException) as error:
            reserve(3)
        assert error.value.status_code == status.HTTP_409_CONFLICT
        assert error.value.detail == "You have reached the daily limit of 3 reservations"
        db.rollback()

        assert db.scalar(
            select(func.count())
            .select_from(Reservation)
            .where(Reservation.recipient_organization_id == recipient_org.organization_id)
        ) == 5

        now[0] = datetime(2030, 1, 1, 21, 0, tzinfo=timezone.utc)
        next_day = reserve(3)
        assert next_day.status == "RESERVED"


def test_daily_reservation_limit_serializes_concurrent_cross_listing_requests(
    database_engine: Engine,
):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        listings = [
            create_listing(db, donor_org, donor_user, stock=10)
            for _ in range(4)
        ]
        now = get_db_utc_now(db)
        db.add_all(
            [
                Reservation(
                    listing_id=listings[0].listing_id,
                    recipient_organization_id=recipient_org.organization_id,
                    reserved_by_user_id=recipient_user.user_id,
                    reserved_portions=1,
                    status="CANCELLED",
                    reserved_at=now,
                ),
                Reservation(
                    listing_id=listings[1].listing_id,
                    recipient_organization_id=recipient_org.organization_id,
                    reserved_by_user_id=recipient_user.user_id,
                    reserved_portions=1,
                    status="COMPLETED",
                    reserved_at=now,
                ),
            ]
        )
        db.commit()
        listing_ids = [listing.listing_id for listing in listings[2:]]
        recipient_org_id = recipient_org.organization_id
        recipient_user_id = recipient_user.user_id

    barrier = Barrier(2)

    def reserve(listing_id: int) -> int:
        with test_sessions() as db:
            recipient_org_row = db.get(Organization, recipient_org_id)
            recipient_user_row = db.get(User, recipient_user_id)
            barrier.wait(timeout=10)
            try:
                create_reservation(
                    ReservationCreateRequest(
                        listing_id=listing_id,
                        reserved_portions=1,
                        scheduled_pickup_at=now + timedelta(hours=2),
                    ),
                    db,
                    (recipient_user_row, recipient_org_row),
                )
                return status.HTTP_201_CREATED
            except HTTPException as error:
                db.rollback()
                return error.status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(reserve, listing_ids))

    assert results.count(status.HTTP_201_CREATED) == 1
    assert results.count(status.HTTP_409_CONFLICT) == 1

    with test_sessions() as db:
        assert db.scalar(
            select(func.count())
            .select_from(Reservation)
            .where(Reservation.recipient_organization_id == recipient_org_id)
        ) == 3


def test_daily_limit_stays_serialized_when_overdue_cleanup_runs(
    database_engine: Engine, monkeypatch
):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        overdue_recipient = create_org(db, "RECIPIENT")
        overdue_user = create_user(db, overdue_recipient, "RECIPIENT")
        listings = [
            create_listing(db, donor_org, donor_user, stock=10)
            for _ in range(4)
        ]
        now = get_db_utc_now(db)
        overdue_listing = create_listing(
            db,
            donor_org,
            donor_user,
            stock=1,
            status="RESERVED",
            deadline=now + timedelta(hours=6),
        )
        db.add_all(
            [
                Reservation(
                    listing_id=listings[0].listing_id,
                    recipient_organization_id=recipient_org.organization_id,
                    reserved_by_user_id=recipient_user.user_id,
                    reserved_portions=1,
                    status="CANCELLED",
                    reserved_at=now,
                ),
                Reservation(
                    listing_id=listings[1].listing_id,
                    recipient_organization_id=recipient_org.organization_id,
                    reserved_by_user_id=recipient_user.user_id,
                    reserved_portions=1,
                    status="COMPLETED",
                    reserved_at=now,
                ),
                Reservation(
                    listing_id=overdue_listing.listing_id,
                    recipient_organization_id=overdue_recipient.organization_id,
                    reserved_by_user_id=overdue_user.user_id,
                    reserved_portions=1,
                    scheduled_pickup_at=now - timedelta(minutes=20),
                    status="RESERVED",
                    reserved_at=now - timedelta(hours=1),
                ),
            ]
        )
        db.commit()
        listing_ids = [listing.listing_id for listing in listings[2:]]
        overdue_reservation_id = db.scalar(
            select(Reservation.reservation_id).where(
                Reservation.listing_id == overdue_listing.listing_id
            )
        )
        recipient_org_id = recipient_org.organization_id
        recipient_user_id = recipient_user.user_id

    monkeypatch.setattr(reservations_router, "get_db_utc_now", lambda _db: now)
    cleanup_barrier = Barrier(2)
    original_cleanup = reservations_router.release_overdue_reservations

    def synchronized_cleanup(db: Session, cleanup_now: datetime) -> int:
        cleanup_barrier.wait(timeout=10)
        return original_cleanup(db, cleanup_now)

    monkeypatch.setattr(
        reservations_router, "release_overdue_reservations", synchronized_cleanup
    )

    def reserve(listing_id: int) -> int:
        with test_sessions() as db:
            recipient_org_row = db.get(Organization, recipient_org_id)
            recipient_user_row = db.get(User, recipient_user_id)
            try:
                create_reservation(
                    ReservationCreateRequest(
                        listing_id=listing_id,
                        reserved_portions=1,
                        scheduled_pickup_at=now + timedelta(hours=2),
                    ),
                    db,
                    (recipient_user_row, recipient_org_row),
                )
                return status.HTTP_201_CREATED
            except HTTPException as error:
                db.rollback()
                return error.status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(reserve, listing_ids))

    assert results.count(status.HTTP_201_CREATED) == 1
    assert results.count(status.HTTP_409_CONFLICT) == 1

    with test_sessions() as db:
        assert db.get(Reservation, overdue_reservation_id).status == "NO_SHOW"
        assert db.scalar(
            select(func.count())
            .select_from(Reservation)
            .where(Reservation.recipient_organization_id == recipient_org_id)
        ) == 3


def test_reservation_waiting_across_istanbul_midnight_uses_creation_time(
    database_engine: Engine, monkeypatch
):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    before_midnight = datetime(2030, 1, 1, 20, 59, 59, tzinfo=timezone.utc)
    after_midnight = datetime(2030, 1, 1, 21, 0, tzinfo=timezone.utc)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        listings = [
            create_listing(
                db,
                donor_org,
                donor_user,
                stock=10,
                deadline=datetime(2030, 1, 3, tzinfo=timezone.utc),
            )
            for _ in range(4)
        ]
        db.add_all(
            [
                Reservation(
                    listing_id=listings[index].listing_id,
                    recipient_organization_id=recipient_org.organization_id,
                    reserved_by_user_id=recipient_user.user_id,
                    reserved_portions=1,
                    status=reservation_status,
                    reserved_at=datetime(2030, 1, 1, 20, 0, tzinfo=timezone.utc),
                )
                for index, reservation_status in enumerate(
                    ("CANCELLED", "COMPLETED", "NO_SHOW")
                )
            ]
        )
        db.commit()
        recipient_org_id = recipient_org.organization_id
        recipient_user_id = recipient_user.user_id
        listing_id = listings[3].listing_id

    lock_holder = test_sessions()
    locked_recipient = lock_holder.scalar(
        select(Organization)
        .where(Organization.organization_id == recipient_org_id)
        .with_hint(Organization, "WITH (UPDLOCK, ROWLOCK)", "mssql")
    )
    assert locked_recipient is not None

    lock_attempted = Event()
    request_finished = Event()
    clock_values = iter((before_midnight, after_midnight))
    monkeypatch.setattr(
        reservations_router, "get_db_utc_now", lambda _db: next(clock_values)
    )
    original_scalar = Session.scalar

    def signal_lock_attempt(
        db: Session, statement, *args, **kwargs
    ):
        if db.info.get("watch_recipient_lock"):
            lock_attempted.set()
        return original_scalar(db, statement, *args, **kwargs)

    monkeypatch.setattr(Session, "scalar", signal_lock_attempt)

    def reserve_after_lock_wait() -> int:
        try:
            with test_sessions() as db:
                recipient_org_row = db.get(Organization, recipient_org_id)
                recipient_user_row = db.get(User, recipient_user_id)
                db.info["watch_recipient_lock"] = True
                reservation = create_reservation(
                    ReservationCreateRequest(
                        listing_id=listing_id,
                        reserved_portions=1,
                        scheduled_pickup_at=after_midnight + timedelta(hours=2),
                    ),
                    db,
                    (recipient_user_row, recipient_org_row),
                )
                return reservation.reservation_id
        finally:
            request_finished.set()

    try:
        with ThreadPoolExecutor(max_workers=1) as pool:
            future = pool.submit(reserve_after_lock_wait)
            try:
                assert lock_attempted.wait(timeout=10)
                assert not request_finished.wait(timeout=0.2)
            finally:
                lock_holder.commit()
            reservation_id = future.result(timeout=10)
    finally:
        lock_holder.close()

    with test_sessions() as db:
        created = db.get(Reservation, reservation_id)
        assert created.reserved_at == after_midnight
        assert created.reserved_at.astimezone(
            reservations_router.RESERVATION_LIMIT_TIMEZONE
        ).date().isoformat() == "2030-01-02"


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
        reservation = db.get(Reservation, reservation_id)
        reservation.status = "CANCELLED"
        db.commit()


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

        with pytest.raises(HTTPException) as listing_error:
            cancel_listing(
                listing_id,
                db,
                (donor_user, donor_org),
            )
        assert listing_error.value.status_code == 409
        with pytest.raises(HTTPException) as reservation_error:
            cancel_reservation(
                reservation_id,
                db,
                (recipient_user, recipient_org),
            )
        assert reservation_error.value.status_code == 409

    with test_sessions() as db:
        assert db.get(FoodListing, listing_id).status == "CANCELLED"
        assert db.get(Reservation, reservation_id).status == "CANCELLED"


def test_recipient_cancellation_releases_stock(database_engine: Engine):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        listing = create_listing(db, donor_org, donor_user, stock=2, status="RESERVED")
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
        recipient_org_id = recipient_org.organization_id
        recipient_user_id = recipient_user.user_id

    with test_sessions() as db:
        result = cancel_reservation(
            reservation_id,
            db,
            (db.get(User, recipient_user_id), db.get(Organization, recipient_org_id)),
        )
        assert result.status == "CANCELLED"

    with test_sessions() as db:
        assert db.get(Reservation, reservation_id).status == "CANCELLED"
        assert db.get(FoodListing, listing_id).status == "OPEN"


def test_reservation_edit_enforces_stock_and_recalculates_listing(database_engine: Engine):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        listing = create_listing(db, donor_org, donor_user, stock=3, status="RESERVED")
        now = get_db_utc_now(db)
        reservations = [
            Reservation(
                listing_id=listing.listing_id,
                recipient_organization_id=recipient_org.organization_id,
                reserved_by_user_id=recipient_user.user_id,
                reserved_portions=portions,
                scheduled_pickup_at=now + timedelta(hours=2),
                status="RESERVED",
                is_confirmed=False,
                reserved_at=now,
            )
            for portions in (2, 1)
        ]
        db.add_all(reservations)
        db.commit()
        listing_id = listing.listing_id
        edited_reservation_id = reservations[0].reservation_id
        recipient_org_id = recipient_org.organization_id
        recipient_user_id = recipient_user.user_id

    with test_sessions() as db:
        recipient_ctx = (
            db.get(User, recipient_user_id),
            db.get(Organization, recipient_org_id),
        )
        with pytest.raises(HTTPException) as error:
            update_reservation(
                edited_reservation_id,
                ReservationUpdateRequest(reserved_portions=3),
                db,
                recipient_ctx,
            )
        assert error.value.status_code == status.HTTP_409_CONFLICT
        db.rollback()

        updated = update_reservation(
            edited_reservation_id,
            ReservationUpdateRequest(reserved_portions=1),
            db,
            recipient_ctx,
        )
        assert updated.reserved_portions == 1

    with test_sessions() as db:
        assert db.get(Reservation, edited_reservation_id).reserved_portions == 1
        assert db.get(FoodListing, listing_id).status == "OPEN"


@pytest.mark.parametrize(
    ("elapsed_seconds", "expected_released", "expected_reservation_status", "expected_listing_status"),
    [
        (14 * 60 + 59, 0, "RESERVED", "RESERVED"),
        (15 * 60, 1, "NO_SHOW", "OPEN"),
        (15 * 60 + 1, 1, "NO_SHOW", "OPEN"),
    ],
)
def test_scheduled_pickup_no_show_boundaries(
    database_engine: Engine,
    elapsed_seconds: int,
    expected_released: int,
    expected_reservation_status: str,
    expected_listing_status: str,
):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        listing = create_listing(db, donor_org, donor_user, stock=2)
        db.flush()
        now = get_db_utc_now(db)
        reservation = Reservation(
            listing_id=listing.listing_id,
            recipient_organization_id=recipient_org.organization_id,
            reserved_by_user_id=recipient_user.user_id,
            reserved_portions=2,
            scheduled_pickup_at=now - timedelta(seconds=elapsed_seconds),
            status="RESERVED",
            is_confirmed=False,
            reserved_at=now - timedelta(hours=1),
        )
        db.add(reservation)
        db.flush()
        listing.status = "RESERVED"
        db.commit()

        reservation_id = reservation.reservation_id
        listing_id = listing.listing_id
        released = release_overdue_reservations(db, now)
        assert released == expected_released

    with test_sessions() as db:
        assert db.get(Reservation, reservation_id).status == expected_reservation_status
        assert db.get(FoodListing, listing_id).status == expected_listing_status
        if expected_reservation_status == "RESERVED":
            reservation = db.get(Reservation, reservation_id)
            reservation.status = "CANCELLED"
            db.commit()


def test_no_show_listing_deadline_and_missing_scheduled_pickup_fallback(
    database_engine: Engine,
):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        now = get_db_utc_now(db)

        expired_listing = create_listing(
            db, donor_org, donor_user, stock=5, deadline=now - timedelta(seconds=1)
        )
        expired_reservation = Reservation(
            listing_id=expired_listing.listing_id,
            recipient_organization_id=recipient_org.organization_id,
            reserved_by_user_id=recipient_user.user_id,
            reserved_portions=1,
            scheduled_pickup_at=now - timedelta(minutes=15),
            status="RESERVED",
            is_confirmed=False,
            reserved_at=now - timedelta(hours=1),
        )
        fallback_listing = create_listing(
            db, donor_org, donor_user, stock=5, deadline=now + timedelta(seconds=1)
        )
        fallback_reservation = Reservation(
            listing_id=fallback_listing.listing_id,
            recipient_organization_id=recipient_org.organization_id,
            reserved_by_user_id=recipient_user.user_id,
            reserved_portions=1,
            scheduled_pickup_at=None,
            status="RESERVED",
            is_confirmed=False,
            reserved_at=now,
        )
        db.add_all([expired_reservation, fallback_reservation])
        db.flush()
        expired_listing.status = "RESERVED"
        fallback_listing.status = "RESERVED"
        db.commit()

        expired_listing_id = expired_listing.listing_id
        expired_reservation_id = expired_reservation.reservation_id
        fallback_listing_id = fallback_listing.listing_id
        fallback_reservation_id = fallback_reservation.reservation_id
        fallback_deadline = fallback_listing.pickup_deadline

        assert release_overdue_reservations(db, now) == 1

    with test_sessions() as db:
        assert db.get(Reservation, expired_reservation_id).status == "NO_SHOW"
        assert db.get(Reservation, fallback_reservation_id).status == "RESERVED"
        assert release_overdue_reservations(db, fallback_deadline) == 1

    with test_sessions() as db:
        assert db.get(Reservation, expired_reservation_id).status == "NO_SHOW"
        assert db.get(FoodListing, expired_listing_id).status == "EXPIRED"
        assert db.get(Reservation, fallback_reservation_id).status == "NO_SHOW"
        assert db.get(FoodListing, fallback_listing_id).status == "EXPIRED"


@pytest.mark.parametrize("initial_listing_status", ["CANCELLED", "COMPLETED"])
@pytest.mark.parametrize("pickup_minutes_ago", [0, 15])
def test_no_show_rejects_active_reservations_on_terminal_listings(
    database_engine: Engine,
    initial_listing_status: str,
    pickup_minutes_ago: int,
):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        now = get_db_utc_now(db)
        valid_listing = create_listing(db, donor_org, donor_user, stock=1, status="RESERVED")
        valid_reservation = Reservation(
            listing_id=valid_listing.listing_id,
            recipient_organization_id=recipient_org.organization_id,
            reserved_by_user_id=recipient_user.user_id,
            reserved_portions=1,
            scheduled_pickup_at=now - timedelta(minutes=15),
            status="RESERVED",
            reserved_at=now - timedelta(hours=1),
        )
        db.add(valid_reservation)
        db.flush()
        listing = create_listing(
            db, donor_org, donor_user, stock=5, status=initial_listing_status
        )
        reservation = Reservation(
            listing_id=listing.listing_id,
            recipient_organization_id=recipient_org.organization_id,
            reserved_by_user_id=recipient_user.user_id,
            reserved_portions=1,
            scheduled_pickup_at=now - timedelta(minutes=pickup_minutes_ago),
            status="RESERVED",
            is_confirmed=False,
            reserved_at=now - timedelta(hours=1),
        )
        db.add(reservation)
        db.commit()
        listing_id = listing.listing_id
        reservation_id = reservation.reservation_id
        valid_reservation_id = valid_reservation.reservation_id

        with pytest.raises(RuntimeError, match="has active RESERVED reservation"):
            release_overdue_reservations(db, now)
        assert not db.dirty

    with test_sessions() as db:
        assert db.get(Reservation, reservation_id).status == "RESERVED"
        assert db.get(Reservation, reservation_id).no_show_at is None
        assert db.get(FoodListing, listing_id).status == initial_listing_status
        assert db.get(Reservation, valid_reservation_id).status == "RESERVED"
        assert db.get(Reservation, valid_reservation_id).no_show_at is None
        # Remove deliberately invalid state from this shared test database.
        db.get(Reservation, reservation_id).status = "CANCELLED"
        db.get(Reservation, valid_reservation_id).status = "CANCELLED"
        db.commit()


def test_completed_listing_requires_all_stock_completed(database_engine: Engine):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        now = get_db_utc_now(db)
        listing = create_listing(db, donor_org, donor_user, stock=2, status="RESERVED")
        reservations = [
            Reservation(
                listing_id=listing.listing_id,
                recipient_organization_id=recipient_org.organization_id,
                reserved_by_user_id=recipient_user.user_id,
                reserved_portions=1,
                scheduled_pickup_at=now + timedelta(hours=1),
                status="RESERVED",
                reserved_at=now,
            )
            for _ in range(2)
        ]
        db.add_all(reservations)
        db.commit()
        listing_id = listing.listing_id
        reservation_ids = [r.reservation_id for r in reservations]
        complete_reservation(reservation_ids[0], db, (donor_user, donor_org))
        assert listing.status == "RESERVED"
        complete_reservation(reservation_ids[1], db, (donor_user, donor_org))
        assert listing.status == "COMPLETED"
        assert release_overdue_reservations(db, now + timedelta(hours=2)) == 0
        recalculate_listing_status(db, listing, now)
        assert listing.status == "COMPLETED"

        reservations[0].status = "RESERVED"
        db.flush()
        with pytest.raises(RuntimeError, match="inconsistent reservation stock"):
            recalculate_listing_status(db, listing, now)
        db.rollback()

    with test_sessions() as db:
        assert db.get(FoodListing, listing_id).status == "COMPLETED"
        assert all(
            db.get(Reservation, reservation_id).status == "COMPLETED"
            for reservation_id in reservation_ids
        )


def test_completion_and_dispute_resolution(database_engine: Engine):
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=database_engine)
    with test_sessions() as db:
        donor_org = create_org(db, "DONOR")
        donor_user = create_user(db, donor_org, "DONOR")
        recipient_org = create_org(db, "RECIPIENT")
        recipient_user = create_user(db, recipient_org, "RECIPIENT")
        listing = create_listing(db, donor_org, donor_user, stock=3)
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
        listing_id = listing.listing_id
        donor_org_id = donor_org.organization_id
        donor_user_id = donor_user.user_id
        recipient_org_id = recipient_org.organization_id
        recipient_user_id = recipient_user.user_id

        wrong_donor_org = create_org(db, "DONOR")
        wrong_donor_user = create_user(db, wrong_donor_org, "DONOR")
        db.commit()
        wrong_donor_org_id = wrong_donor_org.organization_id
        wrong_donor_user_id = wrong_donor_user.user_id

    with test_sessions() as db:
        with pytest.raises(HTTPException) as unauthorized:
            complete_reservation(
                completed_id,
                db,
                (
                    db.get(User, wrong_donor_user_id),
                    db.get(Organization, wrong_donor_org_id),
                ),
            )
        assert unauthorized.value.status_code == 403

        donor_user = db.get(User, donor_user_id)
        donor_org = db.get(Organization, donor_org_id)
        recipient_user = db.get(User, recipient_user_id)
        recipient_org = db.get(Organization, recipient_org_id)
        completed_result = complete_reservation(
            completed_id,
            db,
            (donor_user, donor_org),
        )
        assert completed_result.status == "COMPLETED"
        assert db.get(FoodListing, listing_id).status == "OPEN"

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
        assert db.get(FoodListing, listing_id).status == "COMPLETED"

    with test_sessions() as db:
        donor_org = db.get(Organization, donor_org_id)
        donor_user = db.get(User, donor_user_id)
        recipient_org = db.get(Organization, recipient_org_id)
        recipient_user = db.get(User, recipient_user_id)
        rejected_ids = []
        for index in range(3):
            rejected = Reservation(
                listing_id=listing_id,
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

        open_listing = create_listing(db, donor_org, donor_user, stock=2)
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

        admin_id = admin.user_id
        donor_org_id = donor_org.organization_id
        recipient_org_id = recipient_org.organization_id
        open_listing_id = open_listing.listing_id
        cancelled_listing_id = cancelled_listing.listing_id
        reservation_id = reservation.reservation_id

    with test_sessions() as db:
        admin = db.get(User, admin_id)
        result = suspend_organization(recipient_org_id, db, admin)
        assert result.verification_status == "SUSPENDED"

    with test_sessions() as db:
        assert db.get(Organization, recipient_org_id).verification_status == "SUSPENDED"
        assert db.get(Reservation, reservation_id).status == "CANCELLED"
        assert db.get(FoodListing, open_listing_id).status == "OPEN"
        assert db.get(FoodListing, cancelled_listing_id).status == "CANCELLED"

        recipient_org = db.get(Organization, recipient_org_id)
        recipient_org.verification_status = "APPROVED"
        db.commit()

        admin = db.get(User, admin_id)
        suspend_organization(donor_org_id, db, admin)

    with test_sessions() as db:
        assert db.get(FoodListing, open_listing_id).status == "CANCELLED"
        assert db.get(Reservation, reservation_id).status == "CANCELLED"
