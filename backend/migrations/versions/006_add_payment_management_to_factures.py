"""Add payment management fields to factures

Revision ID: 006_add_payment_mgmt
Revises: 005_add_facture_runtime_support
Create Date: 2026-04-22 00:00:00.000000

"""

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "006_add_payment_mgmt"
down_revision = "005_add_facture_runtime_support"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ✅ Add paid_amount column to factures table
    op.add_column(
        "factures",
        sa.Column("paid_amount", sa.Numeric(precision=10, scale=2), nullable=False, server_default="0.0"),
    )


def downgrade() -> None:
    # Remove paid_amount column
    op.drop_column("factures", "paid_amount")
