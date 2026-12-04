import { createFileRoute } from '@tanstack/react-router'
import { Report } from '@/features/pilot/report'

export const Route = createFileRoute('/_authenticated/report/')({
  validateSearch: (
    search: Record<string, unknown>
  ): { role: 'cpp' | 'web' } => ({
    role: search.role === 'web' ? 'web' : 'cpp',
  }),
  component: Report,
})
