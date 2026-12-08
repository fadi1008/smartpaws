"""Expand image_url column to support base64 encoded images

Revision ID: 003_expand_image_url
Revises: 002_add_creator_id
Create Date: 2026-04-02 14:25:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '003_expand_image_url'
down_revision = '002_add_creator_id'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Change image_url column from String(500) to Text
    op.alter_column(
        'animals',
        'image_url',
        existing_type=sa.String(500),
        type_=sa.Text,
        existing_nullable=True,
        nullable=True
    )


def downgrade() -> None:
    # Revert to String(500) - note: data longer than 500 chars will be truncated
    op.alter_column(
        'animals',
        'image_url',
        existing_type=sa.Text,
        type_=sa.String(500),
        existing_nullable=True,
        nullable=True
    )
