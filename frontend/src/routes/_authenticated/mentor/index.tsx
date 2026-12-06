import { createFileRoute } from '@tanstack/react-router'
import { Mentor } from '@/features/pilot/mentor'

export const Route = createFileRoute('/_authenticated/mentor/')({
  component: Mentor,
})
