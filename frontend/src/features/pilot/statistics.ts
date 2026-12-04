import { request } from './api'
import type { GrowthPoint, History } from './dashboard'

export async function allHistory(role?: string): Promise<History[]> {
  const rows: History[] = []
  while (true) {
    const page = await request<History[]>(
      `/interviews?limit=100&offset=${rows.length}${role ? `&role_id=${encodeURIComponent(role)}` : ''}`
    )
    rows.push(...page)
    if (page.length < 100) return rows
  }
}
export function comparable(points: GrowthPoint[]): GrowthPoint[] {
  const ordered = points
    .filter((p) => p.complete && p.finished_at && p.comparison_key)
    .slice()
    .sort((a, b) => (a.finished_at || '').localeCompare(b.finished_at || ''))
  const latest = ordered[ordered.length - 1]
  return latest
    ? ordered.filter(
        (p) =>
          p.rubric_version === latest.rubric_version &&
          p.comparison_key === latest.comparison_key
      )
    : []
}
export function calendar(
  points: GrowthPoint[],
  days: number,
  now = new Date()
) {
  const last = new Map<string, GrowthPoint>()
  for (const point of points)
    if (point.finished_at) last.set(point.finished_at.slice(0, 10), point)
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() - days + 1 + i
      )
    )
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
    return { date: key, score: last.get(key)?.overall_score ?? null }
  })
}
