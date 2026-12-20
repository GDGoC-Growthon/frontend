// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RecordBook } from './records'
import { Board } from './Board'

const date = '2026-12-20'
const book: RecordBook = {
  id: 'user-1',
  name: '뽀모',
  participates: true,
  days: {},
  streak: 0,
  received: [0],
  totalSeconds: 9000,
  ranks: [
    { id: 'user-1', name: '뽀모', score: 9000, rank: 1 },
    { id: 'user-2', name: '토마토', score: 60, rank: 2, title: 2 },
  ],
}
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})
afterEach(cleanup)
it('타이틀을 달면 다음 순위 조회 전에도 내 순위와 전체 순위가 함께 바뀐다', () => {
  const props = { date, toast: '', close: vi.fn(), enable: vi.fn(), change: vi.fn() }
  const { rerender } = render(<Board {...props} book={book} />)
  rerender(<Board {...props} book={{ ...book, title: 0 }} />)
  expect(screen.getAllByText('〈시작이 반이다〉')).toHaveLength(2)
  expect(screen.getByText('〈범생이〉')).toBeDefined()
})
