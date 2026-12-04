"""Persist user question edits and freeze question content in new interviews.

Revision ID: f6a015
Revises: e5f013
"""
from alembic import op
import sqlalchemy as sa
import json
revision = 'f6a015'
down_revision = 'e5f013'
branch_labels = None
depends_on = None

def upgrade():
    op.add_column('questions', sa.Column('user_modified', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('questions', sa.Column('source', sa.Text(), nullable=False, server_default=''))
    op.add_column('interviews', sa.Column('question_snapshots', sa.Text(), nullable=True))
    # 只能冻结迁移时可见的题库内容，不推测更早的题目版本。
    connection=op.get_bind()
    fields=('id','role_id','category','content','points','difficulty','evaluation','reference','review_status','source')
    questions={row[0]:dict(zip(fields,row)) for row in connection.execute(sa.text('SELECT '+','.join(fields)+' FROM questions'))}
    for iid,raw in connection.execute(sa.text('SELECT id,question_ids FROM interviews')).fetchall():
        ids=json.loads(raw)
        frozen={qid:questions[qid] for qid in ids if qid in questions}
        connection.execute(sa.text('UPDATE interviews SET question_snapshots=:data WHERE id=:id'),{'data':json.dumps(frozen,ensure_ascii=False),'id':iid})

def downgrade():
    op.drop_column('interviews', 'question_snapshots')
    op.drop_column('questions', 'source')
    op.drop_column('questions', 'user_modified')
