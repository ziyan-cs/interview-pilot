import { Main } from '@/components/layout/main'
import { PageTitle, PilotHeader } from './shared'

export function Guide() {
  return (
    <>
      <PilotHeader section='' />
      <Main>
        <PageTitle>User Guide</PageTitle>
        <article className='mt-6 max-w-3xl space-y-6 text-sm leading-7'>
          <section>
            <h2 className='text-lg font-semibold'>系统设置</h2>
            <p>在系统设置中保存模型配置。连接测试需主动确认，可能产生费用。</p>
          </section>
          <section>
            <h2 className='text-lg font-semibold'>模拟面试</h2>
            <p>
              选择面试官并开始面试，输入回答或使用语音转写；确认内容后发送。结束面试后可查看评估报告。
            </p>
          </section>
          <section>
            <h2 className='text-lg font-semibold'>知识库</h2>
            <p>
              浏览内置岗位资料或已授权目录中的 Markdown
              文件；目录可在设置中授权并在知识库中选择和索引。自定义目录尚不会自动进入面试检索。
            </p>
          </section>
          <section>
            <h2 className='text-lg font-semibold'>数据管理</h2>
            <p>
              系统设置支持备份并导出本地数据库。面试官和题目可在各自管理页面编辑。
            </p>
          </section>
        </article>
      </Main>
    </>
  )
}
