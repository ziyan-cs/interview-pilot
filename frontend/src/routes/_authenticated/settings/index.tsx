import { createFileRoute } from '@tanstack/react-router'
import { SettingsSection } from '@/features/settings/section'

export const Route = createFileRoute('/_authenticated/settings/')({
  component: () => <SettingsSection section='model' />,
})
