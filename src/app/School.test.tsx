// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { School } from './School'
import { dateKey, load } from '../features/records/records'

const student = { name: '김뽀모', id: 'test' }
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
function advance(seconds: number) {
  act(() => {
    vi.setSystemTime(Date.now() + seconds * 1000 - 250)
    vi.advanceTimersByTime(250)
  })
}
function begin() {
  render(<School student={student} exit={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: /50분 \/ 10분/ }))
  click('시작')
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 19, 10))
  vi.stubGlobal('Notification', { permission: 'granted' })
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('휴식 중 게시판 고정과 타이틀 변경 후 단축 자율 학습을 마치고 종례 기록을 확인한다', () => {
  begin()
  advance(5 + 3000 + 4)
  click('게시판')
  click('의자에 본드칠한 고정')
  click('받은 것')
  click('시작이 반이다 달기')
  click('◀ 쉬는 시간')
  expect(load(student)).toMatchObject({ title: 0, pinned: 3 })
  advance(600 + 5)
  click('화장실')
  advance(24)
  click('돌아왔어요')
  advance(3004)
  fireEvent.click(screen.getByRole('button', { name: /엎드려 자기/ }))
  advance(1200)
  click('일어났어요')
  fireEvent.click(screen.getByRole('button', { name: /짧게 한 교시/ }))
  advance(300 + 5 + 1500 + 4)
  fireEvent.click(screen.getByRole('button', { name: /하교하기/ }))
  advance(3)
  const report = within(screen.getByRole('dialog', { name: '오늘 하루 기록' }))
  expect(report.getByText('2시간 5분')).toBeDefined()
  expect(report.getByText('2.5교시')).toBeDefined()
  expect(report.getByText('노력상')).toBeDefined()
  expect(load(student).days[dateKey()].seconds).toBe(7500)
})
it('알림을 거절하면 게시판을 잠그고 시간표는 계속 제공한다', () => {
  vi.stubGlobal('Notification', { permission: 'denied' })
  begin()
  click('괜찮아요')
  advance(3009)
  click('게시판')
  click('잠긴 게시판')
  expect(screen.getByRole('button', { name: '알림 켜고 도전하기' })).toBeDefined()
  click('◀ 쉬는 시간')
  click('시간표')
  expect(screen.getByText('1 / 2교시')).toBeDefined()
})
it('자정 전후로 공부 시간을 나눠 기록한다', () => {
  vi.setSystemTime(new Date(2026, 11, 19, 23, 59, 45))
  begin()
  advance(14)
  advance(1)
  advance(10)
  const { days } = load(student)
  expect(days['2026-12-19'].seconds).toBe(9)
  expect(days['2026-12-20'].seconds).toBe(11)
})

it('필기 모드에서 10초를 넘겨 이탈하면 첫 경고 후 두 번째에 깜지를 요구한다', () => {
  begin()
  advance(5)
  function leaveFor(seconds: number) {
    vi.mocked(document.hasFocus).mockReturnValue(false)
    fireEvent.blur(window)
    advance(seconds)
    vi.mocked(document.hasFocus).mockReturnValue(true)
    fireEvent.focus(window)
  }
  leaveFor(10)
  expect(screen.queryByRole('dialog')).toBeNull()
  leaveFor(11)
  advance(2)
  expect(screen.getByText('경고')).toBeDefined()
  advance(3)
  leaveFor(11)
  advance(2)
  const input = screen.getByLabelText('흐린 문장을 똑같이 따라 쓰세요')
  fireEvent.change(input, { target: { value: '틀린 문장' } })
  expect(screen.getByText('깜지 완료').hasAttribute('disabled')).toBe(true)
  fireEvent.change(input, { target: { value: '공부 중 딴짓을 하지 않겠습니다' } })
  click('깜지 완료')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('컴퓨터 모드에서 알림 응답 기한이 지나면 경고한다', () => {
  const close = vi.fn()
  class MockNotification {
    static permission = 'granted'
    close = close
  }
  vi.stubGlobal('Notification', MockNotification)
  vi.spyOn(Math, 'random').mockReturnValue(0)
  begin()
  advance(5)
  click('컴퓨터 공부 모드로 전환')
  vi.mocked(document.hasFocus).mockReturnValue(false)
  fireEvent.blur(window)
  advance(30)
  advance(29)
  expect(close).not.toHaveBeenCalled()
  advance(1)
  expect(close).toHaveBeenCalledOnce()
  expect(screen.getByText('경고')).toBeDefined()
})
