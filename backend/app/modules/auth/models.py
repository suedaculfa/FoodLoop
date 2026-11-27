from datetime import datetime
from sqlalchemy import BigInteger, CheckConstraint, ForeignKey, Index, text
from sqlalchemy.dialects.mssql import BIT, DATETIMEOFFSET, NVARCHAR, VARCHAR
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base

UTC_NOW_DEFAULT = text("CONVERT(DATETIMEOFFSET(0), TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00'))")


class User(Base):
    __tablename__ = "Users"

    user_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    organization_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey("Organizations.organization_id", ondelete="NO ACTION"),
        nullable=True,
    )
    full_name: Mapped[str] = mapped_column(NVARCHAR(150), nullable=False)
    email: Mapped[str] = mapped_column(NVARCHAR(255), nullable=False, unique=True)
    password_hash: Mapped[str] = mapped_column(NVARCHAR(255), nullable=False)
    role: Mapped[str] = mapped_column(VARCHAR(20), nullable=False)
    is_active: Mapped[bool] = mapped_column(BIT, nullable=False, server_default=text("1"))
    created_at: Mapped[datetime] = mapped_column(
        DATETIMEOFFSET(0), nullable=False, server_default=UTC_NOW_DEFAULT
    )

    __table_args__ = (
        CheckConstraint("role IN ('DONOR', 'RECIPIENT', 'ADMIN')", name="ck_users_role"),
        Index("ix_users_organization_id", "organization_id"),
    )