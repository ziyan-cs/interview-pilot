from typing import Literal
from pydantic import BaseModel, Field
class CreateInterview(BaseModel):
    role_id: str = Field(min_length=1, max_length=100)
class AnswerIn(BaseModel):
    request_id: str = Field(min_length=1, max_length=100)
    question_id: str = Field(min_length=1, max_length=100)
    text: str = Field(min_length=1, max_length=10000)
    transcription_id: str | None = Field(default=None, min_length=1, max_length=100)
class Advice(BaseModel):
    action: Literal['followup','next']
    followup: str = Field(default='', max_length=1000)
class Dimension(BaseModel):
    score: int = Field(ge=0, le=100, strict=True)
    analysis: str = Field(min_length=1)
    evidence_ids: list[str] = Field(min_length=1)
class Evaluation(BaseModel):
    technical_correctness: Dimension
    depth: Dimension
    logic: Dimension
    relevance: Dimension
    expression: Dimension
    strengths: list[str]
    technical_errors: list[str]
    knowledge_gaps: list[str]
    improvements: list[str]
    learning_tasks: list[str]

class RoleOut(BaseModel):
    id: str
    name: str
    description: str
    skills: list[str]
    rubric: str
class MessageOut(BaseModel):
    id: str
    question_id: str
    speaker: str
    text: str
    request_id: str | None
    created_at: str
    knowledge: list[dict] = []
    transcription_id: str | None = None
class InterviewOut(BaseModel):
    id: str
    role_id: str
    status: str
    completed_questions: int
    followups: int
    current_question_id: str | None
    messages: list[MessageOut]
class ReportOut(BaseModel):
    status: str
    report: dict | None
    error: str | None
    rubric_version: str
class HistoryOut(BaseModel):
    id: str
    role_id: str
    status: str
    created_at: str
    report_status: str | None

class TranscriptionOut(BaseModel):
    id: str
    question_id: str
    text: str
    metrics: dict
    requires_confirmation: bool
