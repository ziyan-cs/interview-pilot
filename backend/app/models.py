from datetime import datetime, timezone
from sqlalchemy import String, Text, Integer, ForeignKey, UniqueConstraint, DateTime
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base

def now(): return datetime.now(timezone.utc)
class Role(Base):
    __tablename__ = 'roles'
    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str]
    description: Mapped[str]
    skills: Mapped[str] = mapped_column(Text)
    rubric: Mapped[str] = mapped_column(Text)
class Question(Base):
    __tablename__ = 'questions'
    id: Mapped[str] = mapped_column(String, primary_key=True)
    role_id: Mapped[str] = mapped_column(ForeignKey('roles.id'))
    category: Mapped[str]
    content: Mapped[str] = mapped_column(Text)
    points: Mapped[str]
    difficulty: Mapped[str]
    evaluation: Mapped[str] = mapped_column(Text)
    reference: Mapped[str] = mapped_column(Text)
    review_status: Mapped[str]
    source: Mapped[str] = mapped_column(Text, default='', server_default='')
    title: Mapped[str] = mapped_column(Text, default='', server_default='')
    followups: Mapped[str] = mapped_column(Text, default='[]', server_default='[]')
    knowledge_ids: Mapped[str] = mapped_column(Text, default='[]', server_default='[]')
    interviewer_ids: Mapped[str] = mapped_column(Text, default='[]', server_default='[]')
    active: Mapped[bool] = mapped_column(default=True)
    user_modified: Mapped[bool] = mapped_column(default=False, server_default='0')
class Interview(Base):
    __tablename__ = 'interviews'
    id: Mapped[str] = mapped_column(String, primary_key=True)
    role_id: Mapped[str] = mapped_column(ForeignKey('roles.id'))
    status: Mapped[str] = mapped_column(default='active')
    question_ids: Mapped[str] = mapped_column(Text)
    question_snapshots: Mapped[str | None] = mapped_column(Text, nullable=True)
    plan: Mapped[str | None] = mapped_column(Text, nullable=True)
    stage: Mapped[str | None] = mapped_column(String, nullable=True)
    question_index: Mapped[int] = mapped_column(default=0)
    followups: Mapped[int] = mapped_column(default=0)
    pending_request: Mapped[str | None] = mapped_column(nullable=True)
    interviewer_id: Mapped[str | None] = mapped_column(String, nullable=True)
    interviewer_snapshot: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
class Message(Base):
    __tablename__ = 'messages'
    __table_args__ = (UniqueConstraint('interview_id', 'request_id'),)
    id: Mapped[str] = mapped_column(String, primary_key=True)
    interview_id: Mapped[str] = mapped_column(ForeignKey('interviews.id'))
    question_id: Mapped[str] = mapped_column(ForeignKey('questions.id'))
    speaker: Mapped[str]
    text: Mapped[str] = mapped_column(Text)
    request_id: Mapped[str | None] = mapped_column(nullable=True)
    result: Mapped[str | None] = mapped_column(Text, nullable=True)
    knowledge: Mapped[str | None] = mapped_column(Text, nullable=True)
    phase: Mapped[str | None] = mapped_column(String, nullable=True)
    transcription_id: Mapped[str | None] = mapped_column(ForeignKey('transcriptions.id'), unique=True, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
class Report(Base):
    __tablename__ = 'reports'
    interview_id: Mapped[str] = mapped_column(ForeignKey('interviews.id'), primary_key=True)
    status: Mapped[str]
    data: Mapped[str | None] = mapped_column(Text, nullable=True)
    error: Mapped[str | None] = mapped_column(nullable=True)
    version: Mapped[str]
class Transcription(Base):
    __tablename__ = 'transcriptions'
    id: Mapped[str] = mapped_column(String, primary_key=True)
    interview_id: Mapped[str] = mapped_column(ForeignKey('interviews.id'))
    question_id: Mapped[str] = mapped_column(ForeignKey('questions.id'))
    text: Mapped[str] = mapped_column(Text)
    metrics: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)

class InterviewerProfile(Base):
    __tablename__ = 'interviewer_profiles'
    id: Mapped[str] = mapped_column(String, primary_key=True)
    data: Mapped[str] = mapped_column(Text)
    builtin: Mapped[bool] = mapped_column(default=False)
    sort_order: Mapped[int] = mapped_column(default=100)

class InterviewerTombstone(Base):
    __tablename__ = 'interviewer_tombstones'
    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String)

class TrainingTask(Base):
    __tablename__ = 'training_tasks'
    __table_args__ = (UniqueConstraint('role_id', 'question_id'),)
    id: Mapped[str] = mapped_column(String, primary_key=True)
    role_id: Mapped[str] = mapped_column(ForeignKey('roles.id'))
    question_id: Mapped[str] = mapped_column(ForeignKey('questions.id'))
    question_snapshot: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String, default='pending')
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)

class TrainingEvidence(Base):
    __tablename__ = 'training_evidence'
    id: Mapped[str] = mapped_column(String, primary_key=True)
    task_id: Mapped[str] = mapped_column(ForeignKey('training_tasks.id', ondelete='CASCADE'))
    interview_id: Mapped[str | None] = mapped_column(ForeignKey('interviews.id', ondelete='CASCADE'), nullable=True)
    message_id: Mapped[str | None] = mapped_column(ForeignKey('messages.id', ondelete='CASCADE'), nullable=True)
    kind: Mapped[str] = mapped_column(String)
    text: Mapped[str] = mapped_column(Text)
    result: Mapped[str] = mapped_column(Text, default='')
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)

class CoachMessage(Base):
    __tablename__ = 'coach_messages'
    id: Mapped[str] = mapped_column(String, primary_key=True)
    task_id: Mapped[str] = mapped_column(ForeignKey('training_tasks.id', ondelete='CASCADE'))
    mentor_id: Mapped[str | None] = mapped_column(String, nullable=True)
    speaker: Mapped[str] = mapped_column(String)
    text: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)

class MentorConversation(Base):
    __tablename__ = 'mentor_conversations'
    id: Mapped[str] = mapped_column(String, primary_key=True)
    interviewer_id: Mapped[str] = mapped_column(String)
    role_id: Mapped[str] = mapped_column(ForeignKey('roles.id'))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)

class MentorMessage(Base):
    __tablename__ = 'mentor_messages'
    id: Mapped[str] = mapped_column(String, primary_key=True)
    conversation_id: Mapped[str] = mapped_column(ForeignKey('mentor_conversations.id', ondelete='CASCADE'))
    speaker: Mapped[str] = mapped_column(String)
    text: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)

class LearningGoal(Base):
    __tablename__ = 'learning_goals'
    id: Mapped[str] = mapped_column(String, primary_key=True)
    role_id: Mapped[str] = mapped_column(ForeignKey('roles.id'))
    direction: Mapped[str] = mapped_column(Text, default='')
