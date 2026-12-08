"""Add runtime support for facture contributions and push notifications

Revision ID: 005_add_facture_runtime_support
Revises: 004_add_images_urls_signalements
Create Date: 2026-04-21 00:00:00.000000

"""

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "005_add_facture_runtime_support"
down_revision = "004_add_images_urls_signalements"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("association_id", sa.String(length=36), nullable=True),
    )
    op.create_foreign_key(
        "fk_users_association_id",
        "users",
        "associations",
        ["association_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index("ix_users_association_id", "users", ["association_id"])

    op.add_column(
        "notifications",
        sa.Column("link", sa.String(length=500), nullable=True),
    )

    op.create_table(
        "devices",
        sa.Column("id", sa.String(length=36), primary_key=True, nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=True),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("push_token", sa.String(length=500), nullable=False),
        sa.Column("device_name", sa.String(length=255), nullable=True),
        sa.Column("device_os", sa.String(length=50), nullable=True),
        sa.Column("app_version", sa.String(length=50), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=True),
        sa.Column("last_notification_sent_at", sa.DateTime(), nullable=True),
        sa.Column("last_device_check_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("push_token", name="uq_devices_push_token"),
    )
    op.create_index("ix_devices_user_id", "devices", ["user_id"])
    op.create_index("ix_devices_push_token", "devices", ["push_token"])

    op.create_table(
        "contribution_requests",
        sa.Column("id", sa.String(length=36), primary_key=True, nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=True),
        sa.Column("facture_id", sa.String(length=36), nullable=False),
        sa.Column("contributor_id", sa.String(length=36), nullable=False),
        sa.Column("owner_organization_id", sa.String(length=36), nullable=False),
        sa.Column("proposed_amount", sa.Numeric(10, 2), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("contributor_name", sa.String(length=255), nullable=False),
        sa.Column("contributor_phone", sa.String(length=20), nullable=True),
        sa.Column("contributor_email", sa.String(length=255), nullable=False),
        sa.Column("responded_at", sa.DateTime(), nullable=True),
        sa.Column("response_message", sa.Text(), nullable=True),
        sa.Column("notification_sent", sa.Boolean(), nullable=True),
        sa.ForeignKeyConstraint(["facture_id"], ["factures.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["contributor_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["owner_organization_id"], ["associations.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_contribution_requests_facture_id", "contribution_requests", ["facture_id"])
    op.create_index("ix_contribution_requests_contributor_id", "contribution_requests", ["contributor_id"])
    op.create_index(
        "ix_contribution_requests_owner_organization_id",
        "contribution_requests",
        ["owner_organization_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_contribution_requests_owner_organization_id", table_name="contribution_requests")
    op.drop_index("ix_contribution_requests_contributor_id", table_name="contribution_requests")
    op.drop_index("ix_contribution_requests_facture_id", table_name="contribution_requests")
    op.drop_table("contribution_requests")

    op.drop_index("ix_devices_push_token", table_name="devices")
    op.drop_index("ix_devices_user_id", table_name="devices")
    op.drop_table("devices")

    op.drop_column("notifications", "link")

    op.drop_index("ix_users_association_id", table_name="users")
    op.drop_constraint("fk_users_association_id", "users", type_="foreignkey")
    op.drop_column("users", "association_id")