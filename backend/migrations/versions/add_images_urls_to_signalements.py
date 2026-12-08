"""Add images_urls column to signalements table

Revision ID: 004_add_images_urls_signalements
Revises: 003_expand_image_url
Create Date: 2026-04-04 10:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '004_add_images_urls_signalements'
down_revision = '003_expand_image_url'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add images_urls column to signalements table
    op.add_column(
        'signalements',
        sa.Column('images_urls', sa.JSON, nullable=True, server_default='[]')
    )


def downgrade() -> None:
    # Drop images_urls column from signalements table
    op.drop_column('signalements', 'images_urls')
