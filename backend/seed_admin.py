import os

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.modules.auth.models import User
from app.modules.organizations.models import Organization  # noqa: F401

ADMIN_EMAIL = "admin@foodloop.com"
ADMIN_PASSWORD_ENV = "ADMIN_PASSWORD"
MIN_ADMIN_PASSWORD_LENGTH = 16


def main():
    admin_password = os.getenv(ADMIN_PASSWORD_ENV)
    if not admin_password:
        raise RuntimeError(
            f"{ADMIN_PASSWORD_ENV} must be supplied through the environment."
        )
    if len(admin_password) < MIN_ADMIN_PASSWORD_LENGTH:
        raise ValueError(
            f"{ADMIN_PASSWORD_ENV} must contain at least "
            f"{MIN_ADMIN_PASSWORD_LENGTH} characters."
        )

    db = SessionLocal()
    try:
        old_admin = db.scalar(select(User).where(User.email == "admin@foodloop.local"))
        if old_admin:
            old_admin.email = ADMIN_EMAIL
            old_admin.password_hash = hash_password(admin_password)
            db.commit()
            print("Existing Admin credentials synchronized from the environment.")
            return

        existing = db.scalar(select(User).where(User.email == ADMIN_EMAIL))
        if existing:
            existing.password_hash = hash_password(admin_password)
            db.commit()
            print("Admin credentials synchronized from the environment.")
            return

        admin = User(
            organization_id=None,
            full_name="FoodLoop Admin",
            email=ADMIN_EMAIL,
            password_hash=hash_password(admin_password),
            role="ADMIN",
            is_active=True,
        )
        db.add(admin)
        db.commit()
        print("Admin account created.")
    finally:
        db.close()


if __name__ == "__main__":
    main()