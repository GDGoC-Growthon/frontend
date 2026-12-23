import { expect, it, vi } from 'vitest'
import { ApiError, Client } from './client'
import { SchoolServer } from './school'

function setup() {
  const client = new Client({
    userId: 1,
    name: '연동검사',
    accessToken: 'test',
    refreshToken: 'test',
  })
  const request = vi.spyOn(client, 'request')
  return { server: new SchoolServer(client), request, client }
}

it('목표 유효성 오류는 입력 폼에서 다시 작성할 수 있고 다음 요청을 막지 않는다', async () => {
  const { server, request } = setup()
  request.mockRejectedValueOnce(new ApiError('10자 이내', 400)).mockResolvedValueOnce({})
  const invalid = vi.fn()
  const saved = vi.fn()
  const date = '2099-01-01'
  server.change({ goal: { text: '중간고사준비끝내기📚', date } }, saved, invalid)
  await vi.waitFor(() => expect(invalid).toHaveBeenCalledWith('10자 이내'))
  expect(saved).not.toHaveBeenCalled()
  expect(server.snapshot().failure).toBeUndefined()
  expect(server.snapshot().book.goal).toBeUndefined()
  server.change({ goal: { text: '기말 준비', date } }, saved, invalid)
  await vi.waitFor(() => expect(saved).toHaveBeenCalledOnce())
  expect(server.snapshot().book.goal).toEqual({ text: '기말 준비', date })
})

it('잠긴 게시판은 순위와 상장을 조회하지 않고 권한이 바뀌면 다시 불러온다', async () => {
  const { server, request } = setup()
  request.mockImplementation(async (path) => {
    if (path === '/notification') return { notificationAllowed: true }
    if (path === '/award') return { awards: [] }
    if (path === '/ranking') return { month: 12, rankings: [], myRank: null }
    throw new Error(path)
  })
  server.refresh('board')
  server.syncAlerts(true)
  await vi.waitFor(() =>
    expect(request.mock.calls.map(([path]) => path)).toEqual([
      '/notification',
      '/award',
      '/ranking',
    ]),
  )
  expect(server.snapshot().failure).toBeUndefined()
  expect(server.snapshot().book.participates).toBe(true)
  expect(server.snapshot().book.rankingMonth).toBe(12)
})

it('서버가 보낸 휴식 시간을 점심, 자율 선택, 재접속 후에도 유지하고 다음 수업에만 SHORT를 보낸다', async () => {
  const { server, request, client } = setup()
  const storage = new Map<string, string>()
  vi.stubGlobal('localStorage', storageAdapter(storage))
  vi.stubGlobal('window', {})
  const day = { dailyRecordId: 42, studyDate: '2026-12-21', completedPeriods: 0 }
  request.mockImplementation(async (path) => {
    if (path === '/timetable') return day
    if (path === '/start')
      return { sessionId: 7, scheduledInspections: [], remainingToiletChances: 0 }
    // Deliberately unlike either preset, to catch client-side recomputation.
    if (path === '/7/complete')
      return {
        completedPeriods: 2,
        todayFocusMinutes: 100,
        breakSeconds: 477,
        lunchTimeNext: true,
        remainingToiletChances: 1,
      }
    if (path === '/42/lunch/complete' || path === '/blackboard') return {}
    if (path === '/home')
      return {
        ...day,
        completedPeriods: 2,
        targetPeriods: 2,
        dailyStatus: 'ATTENDING',
        todayFocusMinutes: 100,
        totalStudyMinutes: 100,
        notificationAllowed: false,
      }
    throw new Error(path)
  })
  try {
    server.dispatch({ type: 'start', minutes: 50 })
    server.dispatch({ type: 'tick', seconds: 6 })
    server.dispatch({ type: 'skip', phase: 'class' })
    server.dispatch({ type: 'tick', seconds: 4 })
    await vi.waitFor(() => expect(server.snapshot().session.phase).toBe('lunch'))
    server.dispatch({ type: 'go', phase: 'meal' })
    server.dispatch({ type: 'go', phase: 'extra' })
    server.dispatch({ type: 'extend', minutes: 25 })
    server.dispatch({ type: 'tick', seconds: 476 })
    await vi.waitFor(() =>
      expect(server.snapshot().session).toMatchObject({
        phase: 'break',
        elapsed: 476,
        breakSeconds: 477,
        minutes: 25,
      }),
    )
    const restored = new SchoolServer(client)
    restored.load()
    await vi.waitFor(() => expect(restored.snapshot().session.phase).toBe('break'))
    restored.dispatch({ type: 'tick', seconds: 1 })
    restored.dispatch({ type: 'tick', seconds: 6 })
    await vi.waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        '/start',
        'POST',
        expect.objectContaining({ routineType: 'SHORT', isSelfStudy: true }),
      ),
    )
  } finally {
    vi.unstubAllGlobals()
  }
})

function storageAdapter(data: Map<string, string>) {
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  }
}
