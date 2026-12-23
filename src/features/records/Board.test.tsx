// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RecordBook } from './records'
import { Board, Pinned } from './Board'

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
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})
it('타이틀을 달면 다음 순위 조회 전에도 내 순위와 전체 순위가 함께 바뀐다', () => {
  const props = { date, toast: '', close: vi.fn(), enable: vi.fn(), change: vi.fn() }
  const { rerender } = render(<Board {...props} book={book} />)
  rerender(<Board {...props} book={{ ...book, title: 0 }} />)
  expect(screen.getAllByText('〈시작이 반이다〉')).toHaveLength(2)
  expect(screen.getByText('〈범생이〉')).toBeDefined()
})

it('고정한 누적 공부 시간과 진행 막대에 분 단위까지 반영한다', () => {
  render(<Pinned book={{ ...book, pinned: 6 }} date={date} />)
  expect(screen.getByText('2시간 30분 / 10시간')).toBeDefined()
  expect(screen.getByRole('progressbar').getAttribute('value')).toBe('2.5')
})

it('한국 시간 월 경계에서 랭킹을 다시 요청하고 이전 달 순위를 숨긴다', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-31T23:58:30+09:00'))
  const props = {
    date,
    toast: '',
    close: vi.fn(),
    enable: vi.fn(),
    change: vi.fn(),
    onMonthChange: vi.fn(),
  }
  const { rerender } = render(<Board {...props} book={{ ...book, rankingMonth: 12 }} />)
  expect(screen.getByText('마감까지 1분')).toBeDefined()
  act(() => vi.advanceTimersByTime(31000))
  expect(screen.getByText('곧 마감돼요!')).toBeDefined()
  act(() => vi.advanceTimersByTime(60000))
  expect(props.onMonthChange).toHaveBeenCalledOnce()
  expect(screen.getByText('이달의 공부왕 · 1월')).toBeDefined()
  expect(screen.queryByText('토마토')).toBeNull()
  rerender(<Board {...props} book={{ ...book, rankingMonth: 1 }} />)
  expect(screen.getByText('토마토')).toBeDefined()
  expect(screen.getByText('마감까지 30일 23시간')).toBeDefined()
})
