import { createFileRoute } from '@tanstack/react-router'
import { Interviewers } from '@/features/pilot/interviewers'

export const Route = createFileRoute('/_authenticated/interviewers/')({
  component: Interviewers,
})
