// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { initialSession, readySeconds } from '../features/session/session'
import * as sound from '../features/session/sound'
import { Report } from '../features/records/Report'
import { Attendance } from '../features/session/Attendance'
import { Client } from '../api/client'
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
function begin(minutes: 25 | 50 = 50) {
  render(<School student={student} exit={() => {}} />)
  fireEvent.click(
    screen.getByRole('button', { name: minutes === 50 ? /50분 \/ 10분/ : /25분 \/ 5분/ }),
  )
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
  advance(readySeconds + 3000 + 4)
  click('게시판')
  const board = screen.getByRole('dialog', { name: '게시판' })
  expect(board.querySelector('img[src="/art/award-earned.svg"]')).toBeTruthy()
  expect(board.querySelector('img[src="/art/award-locked.svg"]')).toBeTruthy()
  click('의자에 본드칠한 고정')
  click('받은 것')
  click('시작이 반이다 달기')
  click('◀ 쉬는 시간')
  expect(load(student)).toMatchObject({ title: 0, pinned: 3 })
  advance(600 + readySeconds)
  click('화장실')
  advance(24)
  click('돌아왔어요')
  advance(3004)
  fireEvent.click(screen.getByRole('button', { name: /엎드려 자기/ }))
  advance(1200)
  click('일어났어요')
  fireEvent.click(screen.getByRole('button', { name: /짧게 한 교시/ }))
  expect(screen.getByRole('timer').textContent).toBe('10:00')
  advance(600 + readySeconds + 1500 + 4)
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
  advance(readySeconds + 3004)
  click('게시판')
  click('잠긴 게시판')
  expect(screen.queryByRole('button', { name: '받은 것' })).toBeNull()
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
  expect(days['2026-12-19'].seconds).toBe(14 - readySeconds)
  expect(days['2026-12-20'].seconds).toBe(11)
})

it('필기 모드에서 10초를 넘겨 이탈하면 첫 경고 후 두 번째에 깜지를 요구한다', () => {
  begin()
  advance(readySeconds)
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
  expect(screen.queryByRole('button', { name: '시연 종료' })).toBeNull()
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
  advance(readySeconds)
  click('컴퓨터 공부 모드로 전환')
  vi.mocked(document.hasFocus).mockReturnValue(false)
  fireEvent.blur(window)
  advance(30)
  expect(close).toHaveBeenCalledOnce() // 이탈 안내 종료
  close.mockClear()
  advance(29)
  expect(close).not.toHaveBeenCalled()
  advance(1)
  expect(load(student).days[dateKey()].seconds).toBe(60)
  expect(close).toHaveBeenCalledOnce()
  expect(screen.getByText('경고')).toBeDefined()
})

it('시스템 알림에서 응답하면 교실 호명도 해제되고 이전 클릭은 남지 않는다', () => {
  const title = document.title
  const ring = vi.spyOn(sound, 'ring')
  const focus = vi.spyOn(window, 'focus').mockImplementation(() => {})
  const close = vi.fn()
  const messages: MockNotification[] = []
  class MockNotification {
    static permission = 'granted'
    onclick: (() => void) | null = null
    close = close
    constructor() {
      messages.push(this)
    }
  }
  vi.stubGlobal('Notification', MockNotification)
  vi.spyOn(Math, 'random').mockReturnValue(0)
  begin()
  advance(readySeconds)
  click('컴퓨터 공부 모드로 전환')
  vi.mocked(document.hasFocus).mockReturnValue(false)
  fireEvent.blur(window)
  advance(30)
  expect(screen.getByRole('button', { name: '네!' })).toBeDefined()
  expect(document.title).toContain('출석 확인 중')
  expect(ring.mock.calls).toEqual([['attendance']])
  expect(messages).toHaveLength(2)
  expect(messages[0].onclick).toBeNull()
  close.mockClear()
  const message = messages.at(-1)
  act(() => message?.onclick?.())
  expect(focus).toHaveBeenCalledOnce()
  expect(close).toHaveBeenCalledOnce()
  expect(message?.onclick).toBeNull()
  expect(document.title).toBe(title)
  expect(screen.queryByRole('dialog')).toBeNull()
  advance(31)
  expect(screen.queryByText('경고')).toBeNull()
})

it('목표 입력을 검증하고 달력에서 다음 해 날짜를 골라 저장한다', () => {
  begin()
  advance(readySeconds + 3004)
  click('칠판 — 나의 목표')
  const field = screen.getByPlaceholderText('예) 수능')
  fireEvent.change(field, { target: { value: '가나다라마바사아자차카' } })
  expect(screen.getByText('10자 이내로 써 주세요')).toBeDefined()
  fireEvent.change(field, { target: { value: '기말고사' } })
  const picker = screen.getByRole('button', { name: /D-day 날짜/ })
  fireEvent.click(picker)
  expect(screen.getByRole('button', { name: '2026-12-18' }).hasAttribute('disabled')).toBe(true)
  fireEvent.keyDown(picker, { key: 'Escape' })
  expect(picker.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(picker)
  click('다음 달')
  click('2027-01-11')
  expect(screen.getByText('기말고사 D-23')).toBeDefined()
  fireEvent.change(field, { target: { value: '중간고사준비끝내기📚' } })
  expect(screen.getByText('11 / 10')).toBeDefined()
  expect(screen.getByRole('button', { name: '저장' }).hasAttribute('disabled')).toBe(true)
  fireEvent.change(field, { target: { value: '  기말고사  ' } })
  click('저장')
  expect(load(student).goal).toEqual({ text: '기말고사', date: '2027-01-11' })
  click('칠판 — 나의 목표')
  expect(screen.getByText('2027.01.11')).toBeDefined()
})

it('알림을 차단한 뒤 게시판의 직접 허용 안내에서 권한 변경을 감지한다', async () => {
  const notification = {
    permission: 'default',
    requestPermission: vi.fn(async () => {
      notification.permission = 'denied'
      return 'denied'
    }),
  }
  vi.stubGlobal('Notification', notification)
  begin()
  await act(async () => {
    click('켤게요')
  })
  click('다음에 할게요')
  advance(readySeconds + 3004)
  click('게시판')
  await act(async () => {
    click('알림 켜고 도전하기')
  })
  expect(screen.getByRole('dialog', { name: '알림이 차단되어 있어요' })).toBeDefined()
  click('켰어요')
  expect(screen.getByRole('alert').textContent).toContain('아직 알림이 꺼져 있어요')
  notification.permission = 'granted'
  fireEvent.focus(window)
  expect(screen.queryByRole('button', { name: '잠긴 게시판' })).toBeNull()
  expect(screen.getByText('알림이 켜졌어요')).toBeDefined()
  expect(notification.requestPermission).toHaveBeenCalledOnce()
  act(() => {
    vi.advanceTimersByTime(2300)
  })
  expect(screen.queryByText('알림이 켜졌어요')).toBeNull()
})

it('컴퓨터 공부 모드에서 알림 없이 호명하면 화면 응답으로 복귀한다', () => {
  vi.stubGlobal('Notification', { permission: 'denied' })
  vi.spyOn(Math, 'random').mockReturnValue(0)
  begin()
  click('괜찮아요')
  advance(readySeconds)
  click('컴퓨터 공부 모드로 전환')
  vi.mocked(document.hasFocus).mockReturnValue(false)
  fireEvent.blur(window)
  advance(30)
  vi.mocked(document.hasFocus).mockReturnValue(true)
  fireEvent.focus(window)
  expect(screen.getByText(/김뽀모, 너 딴짓/)).toBeDefined()
  expect(load(student).days[dateKey()].seconds).toBe(30)
  click('네!')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('세 번째 알람을 놓치면 낮잠을 종료하고 기록의 상장을 넘겨 본다', () => {
  begin()
  advance(7000)
  fireEvent.click(screen.getByRole('button', { name: /엎드려 자기/ }))
  advance(1260)
  expect(screen.getByText('김뽀모야!')).toBeDefined()
  advance(60)
  expect(screen.getByText('마지막이다!')).toBeDefined()
  advance(60)
  expect(screen.getByRole('timer').textContent).toBe('00:00')
  click('확인')
  advance(3)
  expect(screen.getByText('노력상 · 첫 교시 완료')).toBeDefined()
  const stars = document.querySelector('.award-stars')
  expect(stars?.getAttribute('aria-hidden')).toBe('true')
  click('다음 상장')
  expect(screen.getByText('학업우수상')).toBeDefined()
  expect(document.querySelector('.award-stars')).not.toBe(stars)
  click('이전 상장')
  expect(screen.getByText('노력상')).toBeDefined()
})

it('재등교 시 현재 시간표는 첫 교시로 시작하고 오늘 공부 시간은 유지한다', () => {
  begin()
  advance(readySeconds + 3004)
  cleanup()
  begin()
  advance(readySeconds)
  expect(screen.getByText('1교시 · 공부 중')).toBeDefined()
  advance(3004)
  click('시간표')
  const timetable = within(screen.getByRole('dialog', { name: '시간표' }))
  expect(timetable.getByText('1 / 2교시')).toBeDefined()
  expect(timetable.getAllByText('1시간 40분')).toHaveLength(2)
})

it.each([
  [readySeconds + 123, '47:57'],
  [readySeconds + 3034, '09:30'],
] as const)('수업 또는 휴식 중 %i초에 조퇴하면 시계를 그대로 유지한다', (seconds, remaining) => {
  begin()
  advance(seconds)
  click('그만하기')
  fireEvent.click(
    within(screen.getByRole('dialog', { name: '그만하기' })).getByRole('button', {
      name: '그만하기',
    }),
  )
  advance(10)
  expect(screen.getByRole('dialog', { name: '조퇴증' })).toBeDefined()
  expect(screen.getByRole('timer').textContent).toBe(remaining)
})

it('권한 요청 대기 중에도 시작하고 늦게 응답이 와도 수업을 다시 시작하지 않는다', async () => {
  let resolve!: (permission: NotificationPermission) => void
  const request = new Promise<NotificationPermission>((done) => {
    resolve = done
  })
  vi.stubGlobal('Notification', { permission: 'default', requestPermission: () => request })
  begin()
  click('켤게요')
  click('알림 없이 시작')
  advance(readySeconds + 60)
  await act(async () => {
    resolve('granted')
    await request
  })
  expect(screen.getByRole('timer').textContent).toBe('49:00')
  expect(screen.getByText('1교시 · 공부 중')).toBeDefined()
})

it('게시판에서 권한 요청이 진행되는 동안 중복 클릭을 막고 교실로 돌아갈 수 있다', () => {
  const requestPermission = vi.fn(() => new Promise<NotificationPermission>(() => {}))
  vi.stubGlobal('Notification', { permission: 'default', requestPermission })
  begin()
  click('괜찮아요')
  advance(readySeconds + 3004)
  click('게시판')
  click('알림 켜고 도전하기')
  const pending = screen.getByRole('button', { name: '알림 응답 대기 중' })
  expect(pending.hasAttribute('disabled')).toBe(true)
  fireEvent.click(pending)
  expect(requestPermission).toHaveBeenCalledOnce()
  click('◀ 쉬는 시간')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('시작 종과 쉬는 시간 종은 전환당 한 번씩 울리고 30초 전 안내음은 별도로 울린다', () => {
  const ring = vi.spyOn(sound, 'ring')
  begin()
  advance(readySeconds - 2)
  advance(2)
  click('수업 넘기기')
  advance(4)
  advance(570)
  advance(30)
  advance(readySeconds - 2)
  expect(ring.mock.calls).toEqual([['start'], ['finish'], ['soon'], ['start']])
})

it.each([25, 50] as const)(
  '넘기기 버튼으로 %i분 수업의 남은 시간만 기록하고 다음 교시로 이동한다',
  (minutes) => {
    begin(minutes)
    expect(screen.queryByRole('button', { name: /넘기기/ })).toBeNull()
    advance(readySeconds + 17)
    expect(screen.getByRole('button', { name: '수업 넘기기' }).textContent).toBe('수업 넘기기')
    click('수업 넘기기')
    expect(screen.getByRole('timer').textContent).toBe('00:00')
    expect(screen.queryByRole('button', { name: /넘기기/ })).toBeNull()
    advance(4)
    expect(screen.getByRole('timer').textContent).toBe(minutes === 50 ? '10:00' : '05:00')
    advance(11)
    expect(screen.getByRole('button', { name: '휴식 넘기기' }).textContent).toBe('휴식 넘기기')
    click('휴식 넘기기')
    expect(screen.queryByRole('button', { name: /넘기기/ })).toBeNull()
    advance(readySeconds)
    expect(screen.getByRole('timer').textContent).toBe(minutes + ':00')
    expect(load(student).days[dateKey()]).toMatchObject({
      seconds: minutes * 60,
      periods: minutes / 50,
    })
    expect(screen.getByRole('button', { name: '수업 넘기기' })).toBeDefined()
  },
)

const player = () => screen.queryByRole('img', { name: '김뽀모 캐릭터' })
function hold(code: string, ms: number) {
  fireEvent.keyDown(window, { code })
  act(() => vi.advanceTimersByTime(ms))
  fireEvent.keyUp(window, { code })
  act(() => vi.advanceTimersByTime(160))
}

it('통로 앞의 칠판과 왼쪽 시간표에 맞춰 E 안내와 열리는 창이 바뀐다', () => {
  begin()
  advance(readySeconds + 3004)
  hold('KeyW', 2400)
  expect(screen.getByRole('status').textContent).toContain('목표 설정')
  expect(fireEvent.keyDown(window, { code: 'KeyE', key: 'e' })).toBe(false)
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.keyUp(window, { code: 'KeyE' })
  const goal = screen.getByRole('dialog', { name: '칠판 — 나의 목표' })
  const input = within(goal).getByRole('textbox')
  const here = player()?.style.transform
  fireEvent.keyDown(input, { code: 'KeyE' })
  hold('KeyA', 800)
  click('취소')
  expect(player()?.style.transform).toBe(here)
  hold('KeyA', 900)
  expect(screen.getByRole('status').textContent).toContain('시간표 열기')
  hold('KeyE', 40)
  expect(screen.getByRole('dialog', { name: '시간표' })).toBeDefined()
  click('닫기')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('쉬는 시간에만 걸을 수 있고 E로 게시판을 열었다가 다음 수업에는 착석한다', () => {
  begin()
  advance(readySeconds)
  hold('KeyW', 200)
  expect(player()).toBeNull()
  click('수업 넘기기')
  advance(4)
  hold('KeyW', 1300)
  expect(player()).not.toBeNull()
  hold('KeyE', 40)
  expect(screen.queryByRole('dialog')).toBeNull()
  hold('KeyW', 1100)
  hold('KeyD', 3000)
  const here = player()?.style.transform
  hold('KeyE', 40)
  expect(screen.getByRole('dialog', { name: '게시판' })).toBeDefined()
  hold('KeyA', 500)
  click('◀ 쉬는 시간')
  expect(player()?.style.transform).toBe(here)
  fireEvent.keyDown(window, { code: 'KeyA' })
  act(() => vi.advanceTimersByTime(200))
  fireEvent.blur(window)
  const stopped = player()?.style.transform
  expect(stopped).not.toBe(here)
  act(() => vi.advanceTimersByTime(500))
  expect(player()?.style.transform).toBe(stopped)
  click('휴식 넘기기')
  expect(player()).toBeNull()
})

it('쉬는 시간에 내 자리로 돌아가 E로 앉고 다시 일어날 수 있다', () => {
  begin()
  advance(readySeconds + 3004)
  hold('KeyW', 2400)
  hold('KeyS', 1700)
  expect(screen.getByRole('status').textContent).toContain('자리에 앉기')
  hold('KeyE', 40)
  act(() => vi.advanceTimersByTime(100))
  expect(player()).not.toBeNull()
  fireEvent.keyDown(window, { code: 'KeyE', repeat: true })
  act(() => vi.advanceTimersByTime(1100))
  expect(player()).toBeNull()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByText('쉬는 시간', { selector: 'p' })).toBeDefined()
  hold('KeyW', 1200)
  expect(player()).not.toBeNull()
})

it('알림을 허용해도 교실에서 응답하면 알림이 닫히고 30초 후 경고가 발생하지 않는다', () => {
  const close = vi.fn()
  class Prompt {
    static permission = 'granted'
    close = close
  }
  vi.stubGlobal('Notification', Prompt)
  vi.spyOn(Math, 'random').mockReturnValue(0)
  begin()
  advance(readySeconds)
  click('컴퓨터 공부 모드로 전환')
  vi.mocked(document.hasFocus).mockReturnValue(false)
  fireEvent.blur(window)
  advance(30)
  expect(close).toHaveBeenCalledOnce()
  close.mockClear()
  expect(screen.getByText('응답 시간 30초')).toBeDefined()
  expect(screen.queryByRole('button', { name: '수업 넘기기' })).toBeNull()
  advance(16)
  expect(screen.getByText('응답 시간 14초')).toBeDefined()
  click('네!')
  expect(close).toHaveBeenCalledOnce()
  advance(15)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(load(student).days[dateKey()].seconds).toBe(61)
})

it('깜지에서 다음 문장을 클릭하면 입력칸으로 돌아가고 마지막 문장은 한 번만 제출한다', () => {
  const resume = vi.fn()
  const lines = ['첫 문장', '둘째 문장', '셋째 문장']
  render(
    <Attendance
      name={student.name}
      teacherX={800}
      resume={resume}
      session={{
        ...initialSession(),
        phase: 'class',
        interruption: 'copy',
        penalty: { inspectionId: 1, copySentences: lines },
      }}
    />,
  )
  for (const [index, value] of lines.entries()) {
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value } })
    const button = screen.getByRole('button', { name: index < 2 ? '다음 문장' : '깜지 완료' })
    button.focus()
    fireEvent.click(button)
    if (index < 2) expect(document.activeElement).toBe(input)
    else fireEvent.click(button)
  }
  expect(resume).toHaveBeenCalledOnce()
})

it.each([false, true])(
  '수업 중 이탈마다 안내를 한 번만 보내며 클릭은 복귀만 요청한다 (PC %s)',
  (computer) => {
    const focus = vi.spyOn(window, 'focus').mockImplementation(() => {})
    const messages: Notice[] = []
    class Notice {
      static permission = 'granted'
      onclick: (() => void) | null = null
      close = vi.fn()
      options: NotificationOptions
      constructor(_title: string, options: NotificationOptions) {
        this.options = options
        messages.push(this)
      }
    }
    vi.stubGlobal('Notification', Notice)
    begin()
    advance(readySeconds)
    if (computer) click('컴퓨터 공부 모드로 전환')
    const hidden = vi.spyOn(document, 'hidden', 'get')
    fireEvent.blur(window)
    hidden.mockReturnValue(true)
    fireEvent(document, new Event('visibilitychange'))
    expect(messages).toHaveLength(1)
    expect(messages[0].options).toMatchObject({
      tag: 'ppomogo-away',
      renotify: true,
      requireInteraction: true,
    })
    expect(messages[0].options.body).toContain(computer ? '호명' : '10초')
    messages[0].onclick?.()
    expect(focus).toHaveBeenCalledOnce()
    hidden.mockReturnValue(false)
    fireEvent.focus(window)
    expect(messages[0].close).toHaveBeenCalledOnce()
    expect(messages[0].onclick).toBeNull()
    hidden.mockReturnValue(true)
    fireEvent(document, new Event('visibilitychange'))
    expect(messages).toHaveLength(2)
    click('수업 넘기기')
    expect(messages[1].close).toHaveBeenCalledOnce()
    advance(4)
    fireEvent.blur(window)
    expect(messages).toHaveLength(2)
  },
)

it('낮잠 알람은 단계별로 재생하고 다음 단계와 기상 시 이전 소리를 멈춘다', () => {
  const ring = vi.spyOn(sound, 'ring')
  const stop = vi.spyOn(sound, 'stopBell')
  begin()
  advance(7000)
  fireEvent.click(screen.getByRole('button', { name: /엎드려 자기/ }))
  advance(1199)
  expect(ring).not.toHaveBeenCalled()
  advance(1)
  advance(60)
  advance(60)
  expect(ring.mock.calls).toEqual([['alarm-1'], ['alarm-2'], ['alarm-3']])
  expect(stop).toHaveBeenCalledTimes(2)
  click('일어났어요')
  expect(stop).toHaveBeenCalledTimes(3)
  expect(screen.getByRole('dialog', { name: '자율 선택' })).toBeDefined()
})

it('상장이 없는 종례에는 장식과 상장 넘기기를 표시하지 않는다', () => {
  render(
    <Report
      early={false}
      name={student.name}
      date={dateKey()}
      day={{ seconds: 0, periods: 0, awards: [] }}
      exit={vi.fn()}
    />,
  )
  expect(screen.getByText('받은 상장이 없어요')).toBeDefined()
  expect(document.querySelector('.award-stars')).toBeNull()
  expect(screen.queryByRole('button', { name: '다음 상장' })).toBeNull()
})

it('컴퓨터 모드 저장을 기다리는 동안 이탈해도 같은 호명 안내를 복귀까지 유지한다', async () => {
  const close = vi.fn()
  const sent = vi.fn()
  class Notice {
    static permission = 'granted'
    close = close
    constructor(_title: string, options: NotificationOptions) {
      sent(options.body)
    }
  }
  vi.stubGlobal('Notification', Notice)
  const client = new Client({
    userId: 1,
    name: student.name,
    accessToken: 'test',
    refreshToken: 'test',
  })
  const day = {
    dailyRecordId: 42,
    studyDate: dateKey(),
    completedPeriods: 0,
    targetPeriods: 2,
    todayFocusMinutes: 0,
    totalStudyMinutes: 0,
    notificationAllowed: true,
  }
  let confirm!: () => void
  const request = vi.spyOn(client, 'request').mockImplementation(async (path) => {
    if (path === '/home' || path === '/timetable') return day
    if (path === '/blackboard') return {}
    if (path === '/award') return { awards: [] }
    if (path === '/ranking') return { month: 12, rankings: [], myRank: null }
    if (path === '/start')
      return { sessionId: 5, scheduledInspections: [], remainingToiletChances: 0 }
    if (path === '/5/mode')
      return new Promise<void>((resolve) => {
        confirm = resolve
      })
    throw new Error(path)
  })
  await act(async () => {
    render(<School student={client.student} client={client} exit={vi.fn()} />)
  })
  fireEvent.click(screen.getByRole('button', { name: /50분 \/ 10분/ }))
  await act(async () => {
    click('시작')
  })
  await act(async () => {
    advance(readySeconds)
  })
  click('컴퓨터 공부 모드로 전환')
  expect(request).toHaveBeenCalledWith('/5/mode', 'PATCH', { studyMode: 'PC' })
  vi.mocked(document.hasFocus).mockReturnValue(false)
  fireEvent.blur(window)
  expect(sent).toHaveBeenCalledWith(expect.stringContaining('호명'))
  await act(async () => {
    confirm()
  })
  fireEvent(document, new Event('visibilitychange'))
  expect(sent).toHaveBeenCalledOnce()
  expect(close).not.toHaveBeenCalled()
  vi.mocked(document.hasFocus).mockReturnValue(true)
  fireEvent.focus(window)
  expect(close).toHaveBeenCalledOnce()
})

it('알림 생성에 실패하면 복귀 시 해결 방법을 안내하고 공부를 유지한다', () => {
  class BrokenNotice {
    static permission = 'granted'
    constructor() {
      throw new Error('not supported')
    }
  }
  vi.stubGlobal('Notification', BrokenNotice)
  begin()
  advance(readySeconds)
  fireEvent.blur(window)
  fireEvent.focus(window)
  expect(screen.getByRole('alert').textContent).toContain('알림을 테스트')
  click('닫기')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByText('1교시 · 공부 중')).toBeDefined()
})

it('게시판에서 테스트 알림을 보낸 후 휴식이 끝나면 출석 처리 없이 알림을 닫는다', () => {
  const close = vi.fn()
  class Notice {
    static permission = 'granted'
    close = close
  }
  vi.stubGlobal('Notification', Notice)
  begin()
  advance(readySeconds + 3004)
  click('게시판')
  click('알림 테스트')
  click('테스트 알림 보내기')
  expect(screen.getByText('배너가 보였나요?', { exact: false })).toBeDefined()
  advance(600 + readySeconds)
  expect(close).toHaveBeenCalledOnce()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByText('2교시 · 공부 중')).toBeDefined()
})

it.each([25, 50] as const)('%i분 수업은 실제 종 종료 전까지 시간을 차감하지 않는다', (minutes) => {
  const bell = Object.assign(new EventTarget(), {
    buffer: { duration: 7 },
  }) as unknown as AudioBufferSourceNode
  vi.spyOn(sound, 'soundEnabled').mockReturnValue(true)
  const play = vi.spyOn(sound, 'ring').mockReturnValue(bell)
  begin(minutes)
  advance(4)
  advance(6)
  expect(play).toHaveBeenCalledOnce()
  expect(screen.getByRole('timer').textContent).toBe(minutes + ':00')
  expect(screen.queryByRole('button', { name: '수업 넘기기' })).toBeNull()
  act(() => {
    bell.dispatchEvent(new Event('ended'))
  })
  expect(screen.getByRole('button', { name: '수업 넘기기' })).toBeDefined()
  advance(1)
  expect(screen.getByRole('timer').textContent).toBe(minutes - 1 + ':59')
  act(() => {
    bell.dispatchEvent(new Event('ended'))
  })
  advance(1)
  expect(screen.getByRole('timer').textContent).toBe(minutes - 1 + ':58')
})

it('브라우저에서 시작음 재생이 차단되어도 준비 단계에서 멈추지 않는다', () => {
  vi.spyOn(sound, 'soundEnabled').mockReturnValue(true)
  vi.spyOn(sound, 'ring').mockReturnValue(undefined)
  begin()
  advance(4)
  act(() => vi.advanceTimersByTime(2000))
  expect(screen.getByRole('button', { name: '수업 넘기기' })).toBeDefined()
  expect(screen.getByRole('timer').textContent).toBe('50:00')
})

it('백그라운드에서 낮잠 22분째 복귀하면 지난 단계는 건너뛰고 3단계만 한 번 울린다', () => {
  const ring = vi.spyOn(sound, 'ring')
  begin()
  advance(7000)
  fireEvent.click(screen.getByRole('button', { name: /엎드려 자기/ }))
  advance(1321)
  advance(10)
  fireEvent(document, new Event('visibilitychange'))
  expect(ring.mock.calls).toEqual([['alarm-3']])
})

it('복구한 낮잠에서 이미 재생한 알람은 반복하지 않고 다음 단계만 울린다', async () => {
  const ring = vi.spyOn(sound, 'ring')
  const client = new Client({
    userId: 1,
    name: student.name,
    accessToken: 'test',
    refreshToken: 'test',
  })
  const session = { ...initialSession(), phase: 'nap', completed: 2, elapsed: 1210, playedAlarm: 1 }
  localStorage.setItem(
    client.storageKey,
    JSON.stringify({ session, dailyRecordId: 5, offset: 0, computer: false }),
  )
  vi.spyOn(client, 'request').mockImplementation(async (path) => {
    if (path === '/home')
      return {
        dailyRecordId: 5,
        studyDate: dateKey(),
        dailyStatus: 'ATTENDING',
        completedPeriods: 2,
        targetPeriods: 2,
        todayFocusMinutes: 100,
        totalStudyMinutes: 100,
        notificationAllowed: true,
      }
    if (path === '/blackboard') return {}
    if (path === '/award') return { awards: [] }
    if (path === '/ranking') return { month: 12, rankings: [], myRank: null }
    throw new Error(path)
  })
  await act(async () => {
    render(<School student={client.student} client={client} exit={vi.fn()} />)
  })
  expect(screen.getByRole('dialog', { name: '낮잠' })).toBeDefined()
  expect(ring).not.toHaveBeenCalled()
  await act(async () => {
    advance(50)
  })
  expect(ring.mock.calls).toEqual([['alarm-2']])
})

it('종 재생 중 나간 화면에서는 뒤늦은 종료 이벤트로 수업을 시작하지 않는다', () => {
  const source = Object.assign(new EventTarget(), {
    buffer: { duration: 7 },
  }) as unknown as AudioBufferSourceNode
  vi.spyOn(sound, 'soundEnabled').mockReturnValue(true)
  vi.spyOn(sound, 'ring').mockReturnValue(source)
  const stop = vi.spyOn(sound, 'stopBell')
  begin()
  advance(4)
  cleanup()
  expect(stop).toHaveBeenCalled()
  const count = stop.mock.calls.length
  source.dispatchEvent(new Event('ended'))
  act(() => vi.advanceTimersByTime(12000))
  expect(stop).toHaveBeenCalledTimes(count)
  expect(load(student).days[dateKey()]?.seconds ?? 0).toBe(0)
})

it('필기 모드 깜지 시연은 수업 중에만 열리고, 완료 후 시간과 첫 경고를 보존한다', () => {
  begin()
  const demo = () => screen.queryByRole('button', { name: '깜지 시연' })
  expect(demo()).toBeNull()
  advance(readySeconds + 13)
  const skipped = screen.getByRole('button', { name: '수업 넘기기' })
  expect(skipped.nextElementSibling).toBe(demo())
  expect(demo()?.className).toBe(skipped.className)
  click('깜지 시연')
  expect(screen.getByText(/어디 갔다 왔어/)).toBeDefined()
  expect(demo()).toBeNull()
  advance(2)
  expect(screen.getByRole('dialog', { name: '벌칙 · 깜지' })).toBeDefined()
  advance(60)
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: '공부 중 딴짓을 하지 않겠습니다' },
  })
  click('깜지 완료')
  expect(screen.getByRole('timer').textContent).toBe('49:47')
  advance(1)
  expect(screen.getByRole('timer').textContent).toBe('49:46')
  fireEvent.blur(window)
  advance(11)
  fireEvent.focus(window)
  advance(2)
  expect(screen.getByText('경고')).toBeDefined()
  advance(3)
  click('수업 넘기기')
  advance(4)
  expect(screen.getByRole('button', { name: '휴식 넘기기' })).toBeDefined()
  expect(demo()).toBeNull()
})

it('컴퓨터 모드 시연에서 응답하면 복귀하고 5초 동안 대답이 없으면 깜지를 연다', () => {
  const ring = vi.spyOn(sound, 'ring')
  begin(25)
  advance(readySeconds)
  click('컴퓨터 공부 모드로 전환')
  click('깜지 시연')
  expect(screen.getByText(/김뽀모, 너 딴짓/)).toBeDefined()
  expect(ring).toHaveBeenCalledWith('attendance')
  expect(screen.getByText('응답 시간 5초')).toBeDefined()
  click('네!')
  advance(6)
  expect(screen.queryByRole('dialog')).toBeNull()
  click('깜지 시연')
  advance(4)
  expect(screen.getByText('응답 시간 1초')).toBeDefined()
  advance(1)
  click('시연 종료')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('timer').textContent).toBe('24:54')
})

it('서버 연결 시 시연이 제출, 경고 및 예정된 출석 검사 기록을 변경하지 않는다', async () => {
  const client = new Client({
    userId: 1,
    name: student.name,
    accessToken: 'test',
    refreshToken: 'test',
  })
  const request = vi.spyOn(client, 'request').mockImplementation(async (path) => {
    if (path === '/home')
      return {
        dailyRecordId: 5,
        studyDate: dateKey(),
        dailyStatus: 'ATTENDING',
        completedPeriods: 0,
        targetPeriods: 2,
        todayFocusMinutes: 0,
        totalStudyMinutes: 0,
        notificationAllowed: true,
      }
    if (path === '/blackboard') return {}
    if (path === '/award') return { awards: [] }
    if (path === '/ranking') return { month: 12, rankings: [], myRank: null }
    if (path === '/17/pass') return {}
    throw new Error(path)
  })
  const session = { ...initialSession(), phase: 'class', elapsed: 29, studied: 29, warnings: 1 }
  const period = {
    sessionId: 42,
    scheduledInspections: [{ inspectionId: 17, scheduledSecond: 30 }],
  }
  localStorage.setItem(
    client.storageKey,
    JSON.stringify({ session, period, dailyRecordId: 5, offset: 0, computer: false }),
  )
  await act(async () => {
    render(<School student={client.student} client={client} exit={vi.fn()} />)
  })
  const before = localStorage.getItem(client.storageKey)
  request.mockClear()
  click('깜지 시연')
  advance(2)
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: '공부 중 딴짓을 하지 않겠습니다' },
  })
  click('깜지 완료')
  expect(localStorage.getItem(client.storageKey)).toBe(before)
  expect(request).not.toHaveBeenCalled()
  await act(async () => {
    advance(1)
  })
  expect(request).toHaveBeenCalledExactlyOnceWith('/17/pass', 'POST')
  expect(JSON.parse(localStorage.getItem(client.storageKey)!).session).toMatchObject({
    warnings: 1,
    elapsed: 30,
    studied: 30,
  })
})
