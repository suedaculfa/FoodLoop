from datetime import datetime
from sqlalchemy import BigInteger, CheckConstraint, ForeignKey, Index, Integer, UnicodeText, text
from sqlalchemy.dialects.mssql import DATETIMEOFFSET, NVARCHAR, VARCHAR
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base

UTC_NOW_DEFAULT = text("CONVERT(DATETIMEOFFSET(0), TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00'))")


class FoodListing(Base):
    __tablename__ = "FoodListings"

    listing_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    donor_organization_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("Organizations.organization_id", ondelete="NO ACTION"),
        nullable=False,
    )
    created_by_user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("Users.user_id", ondelete="NO ACTION"),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(NVARCHAR(200), nullable=False)
    description: Mapped[str | None] = mapped_column(UnicodeText, nullable=True)
    food_category: Mapped[str] = mapped_column(NVARCHAR(100), nullable=False)
    portion_count: Mapped[int] = mapped_column(Integer, nullable=False)
    pickup_location: Mapped[str] = mapped_column(NVARCHAR(500), nullable=False)
    pickup_deadline: Mapped[datetime] = mapped_column(DATETIMEOFFSET(0), nullable=False)
    status: Mapped[str] = mapped_column(
        VARCHAR(20), nullable=False, server_default=text("'OPEN'")
    )
    created_at: Mapped[datetime] = mapped_column(
        DATETIMEOFFSET(0), nullable=False, server_default=UTC_NOW_DEFAULT
    )
    updated_at: Mapped[datetime] = mapped_column(
        DATETIMEOFFSET(0), nullable=False, server_default=UTC_NOW_DEFAULT
    )

    __table_args__ = (
        CheckConstraint("portion_count > 0", name="ck_food_listings_portion_count"),
        CheckConstraint(
            "status IN ('OPEN', 'RESERVED', 'COMPLETED', 'EXPIRED', 'CANCELLED')",
            name="ck_food_listings_status",
        ),
        Index("ix_food_listings_status_pickup_deadline", "status", "pickup_deadline"),
        Index("ix_food_listings_donor_organization_id", "donor_organization_id"),
        Index("ix_food_listings_created_by_user_id", "created_by_user_id"),
    )