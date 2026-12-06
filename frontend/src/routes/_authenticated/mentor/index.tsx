import { createFileRoute } from '@tanstack/react-router'
import { Mentor } from '@/features/pilot/mentor'

export const Route = createFileRoute('/_authenticated/mentor/')({
  validateSearch: (
    search: Record<string, unknown>
  ): { task?: string; role?: 'cpp' | 'web' } => ({
    task: typeof search.task === 'string' ? search.task : undefined,
    role:
      search.role === 'cpp' || search.role === 'web' ? search.role : undefined,
  }),
  component: Mentor,
})
