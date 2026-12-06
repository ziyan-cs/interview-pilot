"""Persist independent mentor conversations and learner goal."""
from alembic import op
import sqlalchemy as sa

revision = 'e1f023'
down_revision = 'd0e022'
branch_labels = None
depends_on = None

def upgrade():
    op.add_column('coach_messages', sa.Column('mentor_id', sa.String(), nullable=True))
    op.create_table('mentor_conversations', sa.Column('id', sa.String(), primary_key=True), sa.Column('interviewer_id', sa.String(), nullable=False), sa.Column('role_id', sa.String(), sa.ForeignKey('roles.id'), nullable=False), sa.Column('created_at', sa.DateTime(), nullable=False))
    op.create_table('mentor_messages', sa.Column('id', sa.String(), primary_key=True), sa.Column('conversation_id', sa.String(), sa.ForeignKey('mentor_conversations.id', ondelete='CASCADE'), nullable=False), sa.Column('speaker', sa.String(), nullable=False), sa.Column('text', sa.Text(), nullable=False), sa.Column('created_at', sa.DateTime(), nullable=False))
    op.create_table('learning_goals', sa.Column('id', sa.String(), primary_key=True), sa.Column('role_id', sa.String(), sa.ForeignKey('roles.id'), nullable=False), sa.Column('direction', sa.Text(), nullable=False))

def downgrade():
    op.drop_table('mentor_messages')
    op.drop_table('mentor_conversations')
    op.drop_column('coach_messages', 'mentor_id')
    op.drop_table('learning_goals')
