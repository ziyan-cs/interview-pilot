"""Persist evidence-based training tasks and coach dialogue."""
from alembic import op
import sqlalchemy as sa

revision = 'd0e022'
down_revision = 'c9d019'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('training_tasks', sa.Column('id', sa.String(), primary_key=True), sa.Column('role_id', sa.String(), sa.ForeignKey('roles.id'), nullable=False), sa.Column('question_id', sa.String(), sa.ForeignKey('questions.id'), nullable=False), sa.Column('question_snapshot', sa.Text(), nullable=False), sa.Column('status', sa.String(), nullable=False), sa.Column('created_at', sa.DateTime(), nullable=False), sa.UniqueConstraint('role_id', 'question_id'))
    op.create_table('training_evidence', sa.Column('id', sa.String(), primary_key=True), sa.Column('task_id', sa.String(), sa.ForeignKey('training_tasks.id', ondelete='CASCADE'), nullable=False), sa.Column('interview_id', sa.String(), sa.ForeignKey('interviews.id', ondelete='CASCADE')), sa.Column('message_id', sa.String(), sa.ForeignKey('messages.id', ondelete='CASCADE')), sa.Column('kind', sa.String(), nullable=False), sa.Column('text', sa.Text(), nullable=False), sa.Column('result', sa.Text(), nullable=False), sa.Column('created_at', sa.DateTime(), nullable=False))
    op.create_table('coach_messages', sa.Column('id', sa.String(), primary_key=True), sa.Column('task_id', sa.String(), sa.ForeignKey('training_tasks.id', ondelete='CASCADE'), nullable=False), sa.Column('speaker', sa.String(), nullable=False), sa.Column('text', sa.Text(), nullable=False), sa.Column('created_at', sa.DateTime(), nullable=False))


def downgrade():
    op.drop_table('coach_messages')
    op.drop_table('training_evidence')
    op.drop_table('training_tasks')
