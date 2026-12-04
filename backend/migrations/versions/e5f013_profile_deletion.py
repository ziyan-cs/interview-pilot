"""Remember deleted interviewers so initialization does not recreate them.

Revision ID: e5f013
Revises: d4f013
"""
from alembic import op
import sqlalchemy as sa
revision = 'e5f013'
down_revision = 'd4f013'
branch_labels = None
depends_on = None

def upgrade():
    op.create_table('interviewer_tombstones', sa.Column('id',sa.String(),primary_key=True), sa.Column('name',sa.String(),nullable=False))

def downgrade():
    op.drop_table('interviewer_tombstones')
