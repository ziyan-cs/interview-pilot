import { createFileRoute } from '@tanstack/react-router'
import { Questions } from '@/features/pilot/questions'

export const Route = createFileRoute('/_authenticated/questions/')({
  component: Questions,
})
