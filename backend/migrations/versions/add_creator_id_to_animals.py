"""Add creator_id to animals table and make organization_id nullable

Revision ID: 002_add_creator_id
Revises: None (or the previous revision ID)
Create Date: 2024-01-01 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '002_add_creator_id'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Make organization_id nullable
    op.alter_column(
        'animals',
        'organization_id',
        existing_type=sa.String(36),
        nullable=True
    )
    
    # Add creator_id column
    op.add_column(
        'animals',
        sa.Column('creator_id', sa.String(36), nullable=True)
    )
    
    # Add foreign key constraint for creator_id
    op.create_foreign_key(
        'fk_animals_creator_id',
        'animals',
        'users',
        ['creator_id'],
        ['id'],
        ondelete='SET NULL'
    )


def downgrade() -> None:
    # Remove foreign key constraint
    op.drop_constraint('fk_animals_creator_id', 'animals')
    
    # Remove creator_id column
    op.drop_column('animals', 'creator_id')
    
    # Revert organization_id to NOT nullable (if needed)
    op.alter_column(
        'animals',
        'organization_id',
        existing_type=sa.String(36),
        nullable=False
    )
