// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { NotificationTest } from './NotificationTest'
import { Setup } from './Setup'

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const notices: Notice[] = []
class Notice {
  static permission: NotificationPermission = 'granted'
  static requestPermission = vi.fn(async () => {
    Notice.permission = 'granted'
    return Notice.permission
  })
  options: NotificationOptions
  close = vi.fn()
  onerror: (() => void) | null = null
  constructor(_title: string, options: NotificationOptions) {
    this.options = options
    notices.push(this)
  }
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  Notice.permission = 'granted'
  Notice.requestPermission.mockClear()
  vi.stubGlobal('Notification', Notice)
})
afterEach(() => {
  cleanup()
  notices.length = 0
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('이미 허용한 사용자는 시간표를 유지한 채 테스트하고 직접 수신을 확인한다', () => {
  const start = vi.fn()
  render(<Setup start={start} />)
  fireEvent.click(screen.getByRole('button', { name: /25분 \/ 5분/ }))
  click('알림 설정 및 테스트')
  expect(notices).toHaveLength(0)
  click('테스트 알림 보내기')
  expect(notices[0].options).toMatchObject({
    tag: 'ppomogo-test',
    renotify: true,
    requireInteraction: true,
  })
  expect(screen.getByText('화면에 알림 배너가 보였나요?')).toBeDefined()
  click('잘 왔어요')
  expect(notices[0].close).toHaveBeenCalledOnce()
  expect(start).not.toHaveBeenCalled()
  click('시작')
  expect(start).toHaveBeenCalledWith(25)
  expect(Notice.requestPermission).not.toHaveBeenCalled()
})

it.each(['건너뛰고 시작', '잘 왔어요 · 시작'])(
  '첫 권한 허용 후 %s으로 원래 교시를 시작한다',
  async (action) => {
    Notice.permission = 'default'
    const start = vi.fn()
    render(<Setup start={start} />)
    fireEvent.click(screen.getByRole('button', { name: /50분 \/ 10분/ }))
    click('시작')
    await act(async () => {
      click('켤게요')
    })
    expect(start).not.toHaveBeenCalled()
    if (action === '잘 왔어요 · 시작') click('테스트 알림 보내기')
    click(action)
    expect(notices).toHaveLength(action === '잘 왔어요 · 시작' ? 1 : 0)
    expect(start).toHaveBeenCalledExactlyOnceWith(50)
  },
)

it.each([
  ['Macintosh', 'Mac 시스템 설정'],
  ['Windows NT', 'Windows 설정'],
])('배너 미표시 시 %s 안내와 재시도를 제공한다', (ua, hint) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua)
  render(<NotificationTest close={vi.fn()} />)
  click('테스트 알림 보내기')
  click('안 왔어요')
  expect(screen.getByText(new RegExp(hint))).toBeDefined()
  expect(notices[0].close).toHaveBeenCalledOnce()
  click('다시 보내기')
  expect(notices).toHaveLength(2)
  act(() => notices[1].onerror?.())
  expect(screen.getByRole('alert').textContent).toContain('보내지 못했어요')
  click('다시 보내기')
  expect(notices[1].onerror).toBeNull()
  expect(notices[1].close).toHaveBeenCalledOnce()
  expect(notices).toHaveLength(3)
})

it('차단 상태에서는 안내만 표시하고 직접 권한을 켜면 바로 재시도할 수 있다', async () => {
  Notice.permission = 'denied'
  render(<NotificationTest close={vi.fn()} />)
  await act(async () => {
    click('테스트 알림 보내기')
  })
  expect(screen.getByRole('alert').textContent).toContain('사이트 알림')
  expect(notices).toHaveLength(0)
  Notice.permission = 'granted'
  click('다시 보내기')
  expect(notices).toHaveLength(1)
})

it('권한 요청 중 설정을 닫으면 늦은 승인이 도착해도 알림을 보내지 않는다', async () => {
  let resolve!: (permission: NotificationPermission) => void
  const pending = new Promise<NotificationPermission>((done) => {
    resolve = done
  })
  vi.stubGlobal('Notification', { permission: 'default', requestPermission: () => pending })
  const { unmount } = render(<NotificationTest close={vi.fn()} />)
  click('테스트 알림 보내기')
  expect(screen.getByRole('button', { name: '권한 응답 대기 중' }).hasAttribute('disabled')).toBe(
    true,
  )
  unmount()
  vi.stubGlobal('Notification', Notice)
  await act(async () => {
    resolve('granted')
    await pending
  })
  expect(notices).toHaveLength(0)
})

it('테스트 알림을 지원하지 않으면 권한 요청 없이 돌아갈 수 있다', () => {
  Reflect.deleteProperty(window, 'Notification')
  const close = vi.fn()
  render(<NotificationTest close={close} />)
  expect(screen.getByText(/알림을 지원하지 않아요/)).toBeDefined()
  expect(screen.queryByText('테스트 알림 보내기')).toBeNull()
  click('시간표로 돌아가기')
  expect(close).toHaveBeenCalledOnce()
})
