import { createFileRoute } from '@tanstack/react-router'
import { Knowledge } from '@/features/pilot/knowledge'

export const Route = createFileRoute('/_authenticated/knowledge/')({
  validateSearch: (
    search: Record<string, unknown>
  ): { path?: string; line?: number } => ({
    path: typeof search.path === 'string' ? search.path : undefined,
    line:
      typeof search.line === 'number'
        ? search.line
        : Number(search.line) || undefined,
  }),
  component: Knowledge,
})
