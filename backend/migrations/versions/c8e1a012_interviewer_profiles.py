"""Persist interviewer profiles and immutable interview snapshots.

Revision ID: c8e1a012
Revises: b4d6e8f0
"""
from alembic import op
import sqlalchemy as sa
revision='c8e1a012'
down_revision='b4d6e8f0'
branch_labels=None
depends_on=None

def upgrade():
    op.create_table('interviewer_profiles',sa.Column('id',sa.String(),primary_key=True),sa.Column('data',sa.Text(),nullable=False),sa.Column('builtin',sa.Boolean(),nullable=False),sa.Column('sort_order',sa.Integer(),nullable=False))
    with op.batch_alter_table('interviews') as batch:
        batch.add_column(sa.Column('interviewer_id',sa.String(),nullable=True))
        batch.add_column(sa.Column('interviewer_snapshot',sa.Text(),nullable=True))

def downgrade():
    with op.batch_alter_table('interviews') as batch:
        batch.drop_column('interviewer_snapshot');batch.drop_column('interviewer_id')
    op.drop_table('interviewer_profiles')
