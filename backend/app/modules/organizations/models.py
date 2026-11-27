from datetime import datetime
from sqlalchemy import BigInteger, CheckConstraint, ForeignKey, Index, text
from sqlalchemy.dialects.mssql import DATETIMEOFFSET, NVARCHAR, VARCHAR
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base

UTC_NOW_DEFAULT = text("CONVERT(DATETIMEOFFSET(0), TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00'))")


class Organization(Base):
    __tablename__ = "Organizations"

    organization_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(NVARCHAR(200), nullable=False)
    organization_type: Mapped[str] = mapped_column(VARCHAR(20), nullable=False)
    verification_status: Mapped[str] = mapped_column(
        VARCHAR(20), nullable=False, server_default=text("'PENDING'")
    )
    address: Mapped[str | None] = mapped_column(NVARCHAR(500), nullable=True)
    contact_email: Mapped[str] = mapped_column(NVARCHAR(255), nullable=False)
    reviewed_by_user_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey(
            "Users.user_id",
            name="fk_organizations_reviewed_by_user_id",
            ondelete="NO ACTION",
            use_alter=True,
        ),
        nullable=True,
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DATETIMEOFFSET(0), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DATETIMEOFFSET(0), nullable=False, server_default=UTC_NOW_DEFAULT
    )

    __table_args__ = (
        CheckConstraint(
            "organization_type IN ('DONOR', 'RECIPIENT')",
            name="ck_organizations_type",
        ),
        CheckConstraint(
            "verification_status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED')",
            name="ck_organizations_verification_status",
        ),
        Index("ix_organizations_reviewed_by_user_id", "reviewed_by_user_id"),
    )