// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { earned, load, save, total, updateBook } from './records'

afterEach(() => localStorage.clear())

it('20일 등교와 누적 50시간에 상장 여섯 종을 한 번씩 받고 달성한 목표가 해제된다', () => {
  const student = { name: '봄이', id: 'semester' }
  let completed = 0
  for (let day = 1; day <= 20; day++) {
    const date = new Date(Date.UTC(2027, 0, day + 3)).toISOString().slice(0, 10)
    const periods = day === 1 ? 2 : day === 8 ? 4 : 3
    let book = load(student)
    for (let period = 0; period < periods; period++) {
      book = updateBook(book, { completed: 1, studied: 3000, cleanStreak: ++completed }, date, true)
      if (day === 1 && period === 0) book.pinned = 3
    }
    if (day < 20) expect(book.pinned).toBe(3)
    save(book)
  }
  const result = load(student)
  expect(total(result)).toBe(50 * 3600)
  expect(result.pinned).toBeUndefined()
  expect(result.days['2027-01-04'].awards).toEqual([0, 5])
  expect(result.days['2027-01-07'].awards).toEqual([2])
  expect(result.days['2027-01-11'].awards).toEqual([4])
  expect(result.days['2027-01-23'].awards).toEqual([1, 3])
  expect(Object.values(result.days).flatMap((day) => day.awards)).toHaveLength(6)
  expect(earned(result, '2027-02-01')).not.toContain(5)
})
