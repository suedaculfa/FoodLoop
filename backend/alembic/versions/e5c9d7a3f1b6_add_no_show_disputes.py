"""add no-show dispute columns

Revision ID: e5c9d7a3f1b6
Revises: d4b2a8c1e5f3
"""
from alembic import op

revision = "e5c9d7a3f1b6"
down_revision = "d4b2a8c1e5f3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE Reservations ADD dispute_status VARCHAR(20) NULL, disputed_at DATETIMEOFFSET(0) NULL")
    op.execute(
        "ALTER TABLE Reservations ADD CONSTRAINT ck_reservations_dispute_status "
        "CHECK (dispute_status IN ('PENDING', 'ACCEPTED', 'REJECTED'))"
    )


def downgrade() -> None:
    op.drop_constraint("ck_reservations_dispute_status", "Reservations", type_="check")
    op.drop_column("Reservations", "disputed_at")
    op.drop_column("Reservations", "dispute_status")
