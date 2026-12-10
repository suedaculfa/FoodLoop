"""allow multiple active reservations per listing (partial portions)

Revision ID: d4b2a8c1e5f3
Revises: c3a1f0d9b7e2
"""
from alembic import op

revision = "d4b2a8c1e5f3"
down_revision = "c3a1f0d9b7e2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("DROP INDEX IF EXISTS uq_reservations_active_listing ON Reservations")


def downgrade() -> None:
    op.execute(
        "CREATE UNIQUE INDEX uq_reservations_active_listing "
        "ON Reservations (listing_id) WHERE status = 'RESERVED'"
    )
