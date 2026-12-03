"""Track question availability and retrieval evidence.

Revision ID: f2a1c9d0
Revises: 97afd05239bf
"""
from alembic import op
import sqlalchemy as sa

revision = 'f2a1c9d0'
down_revision = '97afd05239bf'
branch_labels = None
depends_on = None

def upgrade():
    op.add_column('questions', sa.Column('active', sa.Boolean(), nullable=False, server_default=sa.true()))
    op.add_column('messages', sa.Column('knowledge', sa.Text(), nullable=True))

def downgrade():
    op.drop_column('messages', 'knowledge')
    op.drop_column('questions', 'active')
