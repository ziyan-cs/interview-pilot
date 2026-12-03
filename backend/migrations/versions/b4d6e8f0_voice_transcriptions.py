"""Store transcription previews and link confirmed voice answers.

Revision ID: b4d6e8f0
Revises: f2a1c9d0
"""
from alembic import op
import sqlalchemy as sa

revision = 'b4d6e8f0'
down_revision = 'f2a1c9d0'
branch_labels = None
depends_on = None

def upgrade():
    op.create_table('transcriptions',
        sa.Column('id', sa.String(), primary_key=True),
        sa.Column('interview_id', sa.String(), sa.ForeignKey('interviews.id'), nullable=False),
        sa.Column('question_id', sa.String(), sa.ForeignKey('questions.id'), nullable=False),
        sa.Column('text', sa.Text(), nullable=False),
        sa.Column('metrics', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False))
    with op.batch_alter_table('messages') as batch:
        batch.add_column(sa.Column('transcription_id', sa.String(), nullable=True))
        batch.create_foreign_key('fk_messages_transcription', 'transcriptions', ['transcription_id'], ['id'])
        batch.create_unique_constraint('uq_messages_transcription', ['transcription_id'])

def downgrade():
    with op.batch_alter_table('messages') as batch:
        batch.drop_constraint('uq_messages_transcription', type_='unique')
        batch.drop_constraint('fk_messages_transcription', type_='foreignkey')
        batch.drop_column('transcription_id')
    op.drop_table('transcriptions')
