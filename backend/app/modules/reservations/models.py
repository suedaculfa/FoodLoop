from datetime import datetime
from sqlalchemy import BigInteger, CheckConstraint, ForeignKey, Index, text
from sqlalchemy.dialects.mssql import DATETIMEOFFSET, VARCHAR
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base

UTC_NOW_DEFAULT = text("CONVERT(DATETIMEOFFSET(0), TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00'))")


class Reservation(Base):
    __tablename__ = "Reservations"

    reservation_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    listing_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("FoodListings.listing_id", ondelete="NO ACTION"),
        nullable=False,
    )
    recipient_organization_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("Organizations.organization_id", ondelete="NO ACTION"),
        nullable=False,
    )
    reserved_by_user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("Users.user_id", ondelete="NO ACTION"),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(
        VARCHAR(20), nullable=False, server_default=text("'RESERVED'")
    )
    reserved_at: Mapped[datetime] = mapped_column(
        DATETIMEOFFSET(0), nullable=False, server_default=UTC_NOW_DEFAULT
    )
    completed_at: Mapped[datetime | None] = mapped_column(DATETIMEOFFSET(0), nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DATETIMEOFFSET(0), nullable=True)
    no_show_at: Mapped[datetime | None] = mapped_column(DATETIMEOFFSET(0), nullable=True)

    __table_args__ = (
        CheckConstraint(
            "status IN ('RESERVED', 'COMPLETED', 'CANCELLED', 'NO_SHOW')",
            name="ck_reservations_status",
        ),
        Index(
            "uq_reservations_active_listing",
            "listing_id",
            unique=True,
            mssql_where=text("status = 'RESERVED'"),
        ),
        Index("ix_reservations_listing_id", "listing_id"),
        Index("ix_reservations_recipient_org_reserved_at", "recipient_organization_id", "reserved_at"),
        Index("ix_reservations_reserved_by_user_id", "reserved_by_user_id"),
    )