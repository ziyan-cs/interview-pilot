from typing import Literal
from pydantic import BaseModel, Field, ConfigDict
class CreateInterview(BaseModel):
    model_config = ConfigDict(json_schema_extra={'examples':[{'role_id':'cpp'}]})
    role_id: str = Field(min_length=1, max_length=100)
    interviewer_id: str | None = Field(default=None, max_length=100)
    mode: Literal['full','special'] = 'full'
    focus: str | None = Field(default=None, max_length=100)
    difficulty: str | None = Field(default=None, max_length=100)
    question_count: int | None = Field(default=None, ge=1, le=20)

class InterviewerData(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    identity: str = Field(min_length=1, max_length=120)
    role_id: Literal['cpp','web']
    avatar: str = Field(default='', max_length=300)
    company: str = Field(default='', max_length=150)
    background: str = Field(default='', max_length=3000)
    specialties: str = Field(default='', max_length=1000)
    style: str = Field(default='', max_length=500)
    difficulty: str = Field(default='', max_length=100)

class InterviewerOut(InterviewerData):
    id: str
    builtin: bool

class AnswerIn(BaseModel):
    model_config = ConfigDict(json_schema_extra={'examples':[{'request_id':'answer-001','question_id':'cpp-01','text':'RAII 将资源所有权绑定到对象生命周期。'}, {'request_id':'voice-001','question_id':'cpp-01','text':'这是确认后的转写文字。','transcription_id':'转写接口返回的 ID'}]})
    request_id: str = Field(min_length=1, max_length=100)
    question_id: str = Field(min_length=1, max_length=100)
    text: str = Field(min_length=1, max_length=10000)
    transcription_id: str | None = Field(default=None, min_length=1, max_length=100)
    knowledge_token: str | None = Field(default=None, max_length=50000)
class Advice(BaseModel):
    action: Literal['followup','clarify','narrow','scenario','next','close','finish']
    followup: str = Field(default='', max_length=1000)
    question: str = Field(default='', max_length=1000)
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
    phase: str | None = None
class InterviewOut(BaseModel):
    id: str
    role_id: str
    status: str
    completed_questions: int
    question_total: int = 4
    finished_at: str | None = None
    interviewer_id: str | None = None
    interviewer_snapshot: dict | None = None
    followups: int
    stage: str | None = None
    current_question_id: str | None
    messages: list[MessageOut]
class ReportOut(BaseModel):
    model_config = ConfigDict(json_schema_extra={'examples':[{'status':'ready','report':{'overall_score':75.0,'voice_observations':[{'message_id':'回答消息 ID','emotion':{'status':'unavailable','raw_label':'<|NEUTRAL|>','model':'SenseVoiceSmall INT8'},'clarity':{'status':'unavailable'},'confidence':{'status':'unavailable'}}],'notice':'仅供学习参考'},'error':None,'rubric_version':'2.0'}]})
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
    mode: str = 'full'
    complete: bool = False
    topic: str | None = None
    overall_score: float | None = None
    interviewer_id: str | None = None
    interviewer_name: str | None = None
    interviewer_avatar: str | None = None

class TranscriptionOut(BaseModel):
    model_config = ConfigDict(json_schema_extra={'examples':[{'id':'转写 ID','question_id':'cpp-01','text':'识别出的文字，请先确认。','metrics':{'duration_seconds':5.0,'emotion':{'status':'unavailable','model':'SenseVoiceSmall INT8','raw_label':'<|NEUTRAL|>'},'clarity':{'status':'unavailable'},'confidence':{'status':'unavailable'}},'requires_confirmation':True}]})
    id: str
    question_id: str
    text: str
    metrics: dict = Field(description='音量、停顿等声学统计；emotion 包含未经校准的模型原始标签，非真实情绪结论')
    requires_confirmation: bool = Field(description='预览必须经用户确认或修改后提交')

class KnowledgeOut(BaseModel):
    id: str
    role_id: str
    title: str
    tags: list[str]
    content: str
    source_type: str
    source: str
    score: float
    document_path: str | None = None
    line: int | None = None

class GrowthPoint(BaseModel):
    interview_id: str
    finished_at: str | None
    rubric_version: str
    overall_score: float
    complete: bool = False
    comparison_key: str | None = None
    dimensions: dict[str, int]
    knowledge_gaps: list[str] = []

class GrowthOut(BaseModel):
    role_id: str
    points: list[GrowthPoint]

class QuestionInput(BaseModel):
    role_id: Literal['cpp','web']
    category: Literal['technical','project','scenario','behavioral']
    content: str = Field(min_length=1,max_length=5000)
    points: str = Field(min_length=1,max_length=2000)
    difficulty: str = Field(min_length=1,max_length=100)
    evaluation: str = Field(min_length=1,max_length=5000)
    reference: str = Field(default='',max_length=5000)
    review_status: str = Field(default='人工录入',max_length=100)
    source: str = Field(default='',max_length=5000)
    title: str = Field(default='',max_length=300)
    followups: list[str] = Field(default_factory=list,max_length=20)
    knowledge_ids: list[str] = Field(default_factory=list,max_length=50)
    interviewer_ids: list[str] = Field(default_factory=list,max_length=100)
    active: bool = True
