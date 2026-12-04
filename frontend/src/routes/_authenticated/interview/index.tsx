import { createFileRoute } from '@tanstack/react-router'
import { Interview } from '@/features/pilot/interview'

export const Route = createFileRoute('/_authenticated/interview/')({
  validateSearch: (
    search: Record<string, unknown>
  ): { role: 'cpp' | 'web'; new?: boolean } => ({
    role: search.role === 'web' ? 'web' : 'cpp',
    new: search.new === true || search.new === 'true' ? true : undefined,
  }),
  component: Interview,
})
