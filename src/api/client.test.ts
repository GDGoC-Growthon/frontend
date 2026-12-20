import { afterEach, expect, it, vi } from 'vitest'
import { authenticate } from './client'
const credentials = { userId: 12, name: '김뽀모', accessToken: 'first', refreshToken: 'refresh' }
afterEach(() => vi.unstubAllGlobals())

it('회원가입 후 로그인하고 동시 인증 만료는 한 번만 갱신한다', async () => {
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    if (url.endsWith('/auth/signup')) return Response.json({ userId: 12 })
    if (url.endsWith('/auth/login')) return Response.json(credentials)
    if (url.endsWith('/auth/token')) return Response.json({ ...credentials, accessToken: 'second' })
    if (new Headers(init.headers).get('Authorization') === 'Bearer second')
      return Response.json({ success: true })
    return Response.json({ message: '만료' }, { status: 401 })
  })
  vi.stubGlobal('fetch', fetcher)
  const client = await authenticate('demo1', 'sample', '김뽀모')
  expect(client.student.userId).toBe(12)
  expect(await Promise.all([client.request('/home'), client.request('/award')])).toEqual([
    { success: true },
    { success: true },
  ])
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/auth/token'))).toHaveLength(1)
})
it('이미 등록한 아이디는 로그인하거나 로컬 계정을 생성하지 않는다', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ message: '아이디 중복' }, { status: 409 })),
  )
  await expect(authenticate('demo1', 'sample', '김뽀모')).rejects.toMatchObject({ status: 409 })
  expect(fetch).toHaveBeenCalledTimes(1)
})

it.each([
  [undefined, false],
  ['false', false],
  ['true', true],
] as const)('배포 시 VITE_ENABLE_SKIP=%s는 넘기기만 제어한다', async (flag, expected) => {
  vi.stubEnv('DEV', false)
  vi.stubEnv('MODE', 'production')
  vi.stubEnv('VITE_ENABLE_SKIP', flag)
  vi.stubGlobal('location', { hostname: 'school.example.org', search: '?demo=1' })
  try {
    vi.resetModules()
    const { canSkip, demo } = await import('./client')
    expect(canSkip).toBe(expected)
    expect(demo).toBe(false)
  } finally {
    vi.unstubAllEnvs()
    vi.resetModules()
  }
})
