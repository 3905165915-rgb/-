import { describe, it, expect, vi } from 'vitest'
import {
  filterTasks,
  emptyTaskFilters,
  isFollowupTask,
  taskDeadline,
} from './task-list'
import type { Task } from './types'
const task = (id: string, dueAt: string): Task => ({
  id,
  dueAt,
  elderId: 'e1',
  title: '观察',
  shift: '早班',
  assignee: '张护理',
  status: 'pending',
})
describe('local task filtering', () => {
  it('keeps legacy and follow-up tasks while excluding guidance content', () => {
    expect(isFollowupTask({})).toBe(true)
    expect(isFollowupTask({ contentType: 'followup_task' })).toBe(true)
    expect(isFollowupTask({ contentType: 'routine_hint' })).toBe(false)
    expect(isFollowupTask({ contentType: 'one_off_reminder' })).toBe(false)
    expect(filterTasks([task('T', ''), { ...task('H', ''), contentType: 'routine_hint' }, { ...task('R', ''), contentType: 'one_off_reminder' }], emptyTaskFilters()).map(row => row.id)).toEqual(['T'])
  })
  it('searches elder name and bed without mutating input', () => {
    const rows = [task('b', ''), task('a', '')]
    const result = filterTasks(rows, { ...emptyTaskFilters(), q: '101' }, [
      { id: 'e1', name: '测试老人', bedLabel: '101床', status: '入住' },
    ])
    expect(result).toHaveLength(2)
    expect(rows.map((row) => row.id)).toEqual(['b', 'a'])
  })
  it('combines exact filters with trimmed keyword search', () => {
    const rows = [task('a', '')]
    expect(
      filterTasks(rows, {
        ...emptyTaskFilters(),
        q: ' 张护理 ',
        shift: '早班',
      }),
    ).toHaveLength(1)
    expect(
      filterTasks(rows, { ...emptyTaskFilters(), status: 'completed' }),
    ).toHaveLength(0)
  })
  it('keeps missing deadlines last in either direction and breaks ties by ID', () => {
    const rows = [
      task('z', ''),
      task('b', '2026-10-20T10:00'),
      task('a', '2026-10-20T10:00'),
      task('c', '2026-10-21T10:00'),
    ]
    expect(
      filterTasks(rows, { ...emptyTaskFilters(), sort: 'due_asc' }).map(
        (row) => row.id,
      ),
    ).toEqual(['a', 'b', 'c', 'z'])
    expect(
      filterTasks(rows, { ...emptyTaskFilters(), sort: 'due_desc' }).map(
        (row) => row.id,
      ),
    ).toEqual(['c', 'a', 'b', 'z'])
  })
  it('parses relative deadlines in Beijing time and leaves placeholders unsorted', () => {
    const today = new Date('2026-10-19T16:01:00Z')
    expect(taskDeadline('今天 10:30', today)).toBe(
      Date.parse('2026-10-20T10:30:00+08:00'),
    )
    expect(taskDeadline('昨天 23:30', today)).toBe(
      Date.parse('2026-10-19T23:30:00+08:00'),
    )
    expect(taskDeadline('今天 24:00', today)).toBeUndefined()
    expect(taskDeadline('2026-02-30T12:00:00+08:00')).toBeUndefined()
    expect(taskDeadline('待确认期限')).toBeUndefined()
  })
  it('orders relative and absolute deadlines in the same Beijing calendar day', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date('2026-10-19T16:01:00Z'))
      const rows = [
        task('placeholder', '待确认期限'),
        task('relative', '今天 09:00'),
        task('absolute', '2026-10-20T01:00:00Z'),
        task('previous', '昨天 23:59'),
      ]
      const sorted = filterTasks(rows, { ...emptyTaskFilters(), sort: 'due_asc' })
      expect(sorted).toEqual([rows[3], rows[2], rows[1], rows[0]])
      expect(sorted[0]).toBe(rows[3])
    } finally {
      vi.useRealTimers()
    }
  })
})
