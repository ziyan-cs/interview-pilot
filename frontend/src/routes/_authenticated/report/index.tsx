import { createFileRoute } from '@tanstack/react-router'
import { Report } from '@/features/pilot/report'

export const Route = createFileRoute('/_authenticated/report/')({
  validateSearch: (
    search: Record<string, unknown>
  ): { role: 'cpp' | 'web'; iid?: string } => ({
    role: search.role === 'web' ? 'web' : 'cpp',
    iid: typeof search.iid === 'string' ? search.iid : undefined,
  }),
  component: Report,
})
