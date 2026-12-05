"""Repair databases stamped a7b017 before its question columns were added.

Revision ID: c9d019
Revises: b8c018
"""
from alembic import op
import sqlalchemy as sa

revision = 'c9d019'
down_revision = 'b8c018'
branch_labels = None
depends_on = None


def upgrade():
    columns = {column['name'] for column in sa.inspect(op.get_bind()).get_columns('questions')}
    for name, default in [('title', ''), ('followups', '[]'), ('knowledge_ids', '[]'), ('interviewer_ids', '[]')]:
        if name not in columns:
            op.add_column('questions', sa.Column(name, sa.Text(), nullable=False, server_default=default))


def downgrade():
    # 这些列也可能由 a7b017 正常创建，不能无条件删除用户题库字段。
    pass
