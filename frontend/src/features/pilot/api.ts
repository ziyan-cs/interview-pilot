// 请求同源后端；生产环境可通过 VITE_API_BASE_URL 指定地址。密钥始终留在后端。
export const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(
  /\/$/,
  ''
)
export type Source = {
  id: string
  title: string
  content: string
  source: string
  source_type: string
  score: number
  document_path?: string | null
  line?: number | null
  usage?: string
}
export type Message = {
  id: string
  question_id: string
  speaker: 'assistant' | 'student'
  text: string
  knowledge: Source[]
  request_id: string | null
  transcription_id: string | null
  created_at?: string
}
export type Interviewer = {
  id: string
  builtin: boolean
  name: string
  identity: string
  role_id: 'cpp' | 'web'
  avatar: string
  company: string
  background: string
  specialties: string
  style: string
  difficulty: string
}
export type Session = {
  id: string
  role_id: string
  interviewer_id?: string | null
  interviewer_snapshot?: Omit<Interviewer, 'builtin'> | null
  status: string
  completed_questions: number
  question_total?: number
  finished_at?: string | null
  followups: number
  current_question_id: string | null
  messages: Message[]
}
export type Answer = {
  request_id: string
  question_id: string
  text: string
  transcription_id?: string
}
export type Transcript = {
  id: string
  text: string
  requires_confirmation: boolean
  metrics: Record<string, unknown>
}
export type Dimension = {
  score: number
  analysis: string
  evidence_ids: string[]
}
export type ReportData = {
  overall_score: number
  technical_correctness: Dimension
  depth: Dimension
  logic: Dimension
  relevance: Dimension
  expression: Dimension
  strengths: string[]
  technical_errors: string[]
  knowledge_gaps: string[]
  improvements: string[]
  learning_tasks: string[]
  knowledge_evidence: Source[]
  voice_observations?: Record<string, unknown>[]
  notice: string
  unanswered_question_ids?: string[]
}
export type Report = {
  status: 'pending' | 'generating' | 'ready' | 'failed'
  report: ReportData | null
  error: string | null
  rubric_version: string
}
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${apiBase}/api/v1${path}`, init)
  } catch {
    throw new Error('无法连接后端，请检查服务是否启动。')
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(
      body?.error?.message || body?.detail || `请求失败 (${response.status})`
    )
  }
  return response.json() as Promise<T>
}
export function json(body: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}
