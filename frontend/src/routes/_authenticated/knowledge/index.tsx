import { createFileRoute } from '@tanstack/react-router'
import { Knowledge } from '@/features/pilot/knowledge'

export const Route = createFileRoute('/_authenticated/knowledge/')({
  component: Knowledge,
})
