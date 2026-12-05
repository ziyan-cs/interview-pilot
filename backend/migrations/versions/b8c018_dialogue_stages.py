"""Persist dialogue phases without changing historical sessions.

Revision ID: b8c018
Revises: a7b017
"""
from alembic import op
import sqlalchemy as sa

revision='b8c018'
down_revision='a7b017'
branch_labels=None
depends_on=None

def upgrade():
    op.add_column('interviews',sa.Column('stage',sa.String(),nullable=True))
    op.add_column('messages',sa.Column('phase',sa.String(),nullable=True))

def downgrade():
    op.drop_column('messages','phase')
    op.drop_column('interviews','stage')
