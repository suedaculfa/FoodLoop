"""add reservation portion, pickup and confirmation columns

Revision ID: c3a1f0d9b7e2
Revises: b2ed8e227101
"""
from alembic import op

revision = "c3a1f0d9b7e2"
down_revision = "b2ed8e227101"
branch_labels = None
depends_on = None


def _add_column(name: str, definition: str) -> None:
    # Kolon elle eklenmisse atlar, yoksa ekler.
    op.execute(
        f"IF COL_LENGTH('Reservations', '{name}') IS NULL "
        f"ALTER TABLE Reservations ADD {name} {definition}"
    )


def upgrade() -> None:
    _add_column("reserved_portions", "INT NOT NULL DEFAULT 1")
    _add_column("scheduled_pickup_at", "DATETIMEOFFSET(0) NULL")
    _add_column("is_confirmed", "BIT NOT NULL DEFAULT 0")
    _add_column("confirmed_at", "DATETIMEOFFSET(0) NULL")
    op.execute(
        "IF OBJECT_ID('ck_reservations_portions', 'C') IS NULL "
        "ALTER TABLE Reservations ADD CONSTRAINT ck_reservations_portions "
        "CHECK (reserved_portions > 0)"
    )


def downgrade() -> None:
    op.drop_constraint("ck_reservations_portions", "Reservations", type_="check")
    op.drop_column("Reservations", "confirmed_at")
    op.drop_column("Reservations", "is_confirmed", mssql_drop_default=True)
    op.drop_column("Reservations", "scheduled_pickup_at")
    op.drop_column("Reservations", "reserved_portions", mssql_drop_default=True)
