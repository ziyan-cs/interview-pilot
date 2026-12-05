"""Add immutable interview plan parameters.

Revision ID: a7b017
Revises: f6a015
"""
from alembic import op
import sqlalchemy as sa
revision='a7b017'
down_revision='f6a015'
branch_labels=None
depends_on=None

def upgrade():
    op.add_column('interviews', sa.Column('plan',sa.Text(),nullable=True))
    op.add_column('questions', sa.Column('title',sa.Text(),nullable=False,server_default=''))
    for name in ('followups','knowledge_ids','interviewer_ids'):
        op.add_column('questions',sa.Column(name,sa.Text(),nullable=False,server_default='[]'))

def downgrade():
    for name in ('interviewer_ids','knowledge_ids','followups','title'):
        op.drop_column('questions',name)
    op.drop_column('interviews','plan')
