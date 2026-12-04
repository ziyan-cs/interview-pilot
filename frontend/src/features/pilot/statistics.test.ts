import { describe, expect, it } from 'vitest'
import type { GrowthPoint } from './dashboard'
import { calendar, comparable } from './statistics'

const p = (
  id: string,
  date: string,
  version: string,
  score: number,
  complete = true
): GrowthPoint => ({
  interview_id: id,
  finished_at: date,
  rubric_version: version,
  overall_score: score,
  complete,
})
describe('评分统计口径', () => {
  it('只比较完整面试及最新评分版本', () => {
    const rows = [
      p('a', '2026-12-01T01:00:00', '1', 90),
      p('b', '2026-12-02T01:00:00', '2', 60),
      p('c', '2026-12-03T01:00:00', '2', 95, false),
      p('d', '2026-12-03T02:00:00', '2', 70),
    ]
    expect(comparable(rows).map((x) => x.interview_id)).toEqual(['b', 'd'])
  })
  it('缺失日期为 null、同一天取最后一份', () => {
    const result = calendar(
      [
        p('a', '2026-12-02T01:00:00', '2', 60),
        p('b', '2026-12-02T12:00:00', '2', 70),
      ],
      3,
      new Date('2026-12-03T00:00:00Z')
    )
    expect(result.map((x) => x.score)).toEqual([null, 70, null])
  })
})
