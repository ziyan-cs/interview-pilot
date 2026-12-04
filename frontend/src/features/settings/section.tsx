// 保留上游 ContentSection 的内容区结构。
import { Separator } from '@/components/ui/separator'
import { SettingsContent } from '@/features/pilot/settings-content'

const titles = {
  model: '模型服务',
  voice: '语音服务',
  knowledge: '知识库权限',
  interview: '面试配置',
  data: '数据管理',
} as const
export function SettingsSection({ section }: { section: keyof typeof titles }) {
  return (
    <div className='flex flex-1 flex-col'>
      <div className='flex-none'>
        <h3 className='text-lg font-medium'>{titles[section]}</h3>
      </div>
      <Separator className='my-4 flex-none' />
      <div className='faded-bottom h-full w-full overflow-y-auto scroll-smooth pe-4 pb-12'>
        <div className='-mx-1 px-1.5 lg:max-w-xl'>
          <SettingsContent key={section} section={section} />
        </div>
      </div>
    </div>
  )
}
