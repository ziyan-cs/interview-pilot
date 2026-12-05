import { createFileRoute } from '@tanstack/react-router'
import { Knowledge } from '@/features/pilot/knowledge'

export const Route = createFileRoute('/_authenticated/knowledge/')({
  validateSearch: (
    search: Record<string, unknown>
  ): { path?: string; line?: number; root?: string } => ({
    path: typeof search.path === 'string' ? search.path : undefined,
    root: typeof search.root === 'string' ? search.root : undefined,
    line:
      typeof search.line === 'number'
        ? search.line
        : Number(search.line) || undefined,
  }),
  component: Knowledge,
})
