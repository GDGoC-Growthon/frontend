import { afterEach, expect, it, vi } from 'vitest'
import proxy from '../../api/proxy'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('Vercel 프록시는 인증과 JSON만 전달하고 서버 오류와 캐시 금지를 유지한다', async () => {
  vi.stubEnv('API_BASE_URL', 'https://api.example.com/api/v1/')
  const upstream = vi.fn().mockResolvedValue(Response.json({ message: '만료' }, { status: 401 }))
  vi.stubGlobal('fetch', upstream)
  const response = await proxy.fetch(
    new Request('https://app.example.com/api/proxy?path=13/mode', {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer test',
        Cookie: 'session=x',
        Origin: 'https://app.example.com',
      },
      body: '{}',
    }),
  )

  const [url, options] = upstream.mock.calls[0]
  expect(url).toBe('https://api.example.com/api/v1/13/mode')
  expect(options).toMatchObject({ method: 'PATCH', body: '{}', redirect: 'error' })
  expect(Object.fromEntries(options.headers)).toEqual({
    authorization: 'Bearer test',
    'content-type': 'application/json',
  })
  expect(response.status).toBe(401)
  expect(response.headers.get('cache-control')).toContain('no-store')
  expect(await response.json()).toEqual({ message: '만료' })
})

it('API 경로 밖으로 나가거나 외부 주소를 지정할 수 없다', async () => {
  const upstream = vi.fn()
  vi.stubGlobal('fetch', upstream)
  for (const path of ['../admin', 'https://other.example', '//other.example', '%2e%2e/admin']) {
    const request = new Request('https://app.example.com/api/proxy?path=' + path)
    expect((await proxy.fetch(request)).status).toBe(404)
  }
  expect(upstream).not.toHaveBeenCalled()
})

it('DELETE는 타이틀 해제 경로에만 본문 없이 전달한다', async () => {
  vi.stubEnv('API_BASE_URL', 'https://api.example.com/api/v1')
  const upstream = vi.fn().mockResolvedValue(Response.json({ equippedTitle: null }))
  vi.stubGlobal('fetch', upstream)
  const remove = (path: string) =>
    proxy.fetch(new Request('https://app.example.com/api/v1/' + path, { method: 'DELETE' }))
  expect((await remove('award/pin')).status).toBe(405)
  expect((await remove('award/equip')).status).toBe(200)
  expect(upstream).toHaveBeenCalledOnce()
  expect(upstream).toHaveBeenCalledWith(
    'https://api.example.com/api/v1/award/equip',
    expect.objectContaining({ method: 'DELETE', body: undefined }),
  )
})
