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
  return { server: new SchoolServer(client), request }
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
    if (path === '/ranking') return { rankings: [], myRank: null }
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
})
