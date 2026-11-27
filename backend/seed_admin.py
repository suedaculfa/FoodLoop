from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.modules.auth.models import User
from app.modules.organizations.models import Organization  # noqa: F401

ADMIN_EMAIL = "admin@foodloop.com"
ADMIN_PASSWORD = "Admin1234!"


def main():
    db = SessionLocal()
    try:
        old_admin = db.scalar(select(User).where(User.email == "admin@foodloop.local"))
        if old_admin:
            old_admin.email = ADMIN_EMAIL
            db.commit()
            print(f"Admin e-postası güncellendi -> {ADMIN_EMAIL} / {ADMIN_PASSWORD}")
            return

        existing = db.scalar(select(User).where(User.email == ADMIN_EMAIL))
        if existing:
            print(f"Admin zaten mevcut: {ADMIN_EMAIL}")
            return

        admin = User(
            organization_id=None,
            full_name="FoodLoop Admin",
            email=ADMIN_EMAIL,
            password_hash=hash_password(ADMIN_PASSWORD),
            role="ADMIN",
            is_active=True,
        )
        db.add(admin)
        db.commit()
        print(f"Admin oluşturuldu -> {ADMIN_EMAIL} / {ADMIN_PASSWORD}")
    finally:
        db.close()


if __name__ == "__main__":
    main()