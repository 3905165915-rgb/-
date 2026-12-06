export const chartColors = {
  completed: '#227b63',
  pending: '#a77336',
  in_progress: '#47788b',
  overdue: '#ae5141',
  not_done: '#726391',
  cancelled: '#829184',
  other: '#657e87',
} as const

export function taskChartColor(status: string) {
  return chartColors[status as keyof typeof chartColors] ?? chartColors.other
}

export function statusSegments<T extends { count: number | null }>(
  groups: T[],
) {
  const total = groups.reduce((sum, group) => sum + (group.count ?? 0), 0)
  let offset = 0
  return {
    total,
    groups: groups.map((group) => {
      const fraction = total ? (group.count ?? 0) / total : 0
      const segment = { ...group, fraction, offset }
      offset += fraction
      return segment
    }),
  }
}

export interface ChartSeries {
  key: string
  label: string
  color: string
}

export interface DailyChartPoint {
  date: string
  value: number | null
  parts?: (number | null)[]
  detail?: string
  opensDetails?: boolean
}

const numberFormat = new Intl.NumberFormat('zh-CN', {
  maximumFractionDigits: 1,
})

export function chartNumber(value: number | null) {
  return value === null ? '—' : numberFormat.format(value)
}

export function chartDay(date: string) {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`
}

/** At most four intervals with integer counts and a zero baseline. */
export function chartScale(peak: number) {
  const target = Math.max(1, peak / 4)
  const magnitude = 10 ** Math.floor(Math.log10(target))
  const step =
    magnitude *
    [1, 2, 2.5, 5, 10].find(
      (multiple) =>
        Number.isInteger(magnitude * multiple) &&
        magnitude * multiple >= target,
    )!
  const intervals = Math.max(2, Math.ceil(peak / step))
  return Array.from({ length: intervals + 1 }, (_, index) => index * step)
}
