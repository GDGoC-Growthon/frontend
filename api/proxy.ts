import { env } from 'node:process'

// Keep requests on the app origin. Only forward headers used by the JSON API.
export default {
  async fetch(request: Request) {
    const { method, headers } = request

    const url = new URL(request.url)
    const path = url.pathname.startsWith('/api/v1/')
      ? url.pathname.slice('/api/v1/'.length)
      : url.searchParams.get('path')
    if (!path || !/^[\w-]+(?:\/[\w-]+)*$/.test(path)) return new Response(null, { status: 404 })

    if (
      !['GET', 'POST', 'PATCH'].includes(method) &&
      !(method === 'DELETE' && path === 'award/equip')
    )
      return new Response(null, { status: 405 })

    const base = env.API_BASE_URL?.replace(/\/$/, '')
    if (!base) return Response.json({ message: 'API 주소가 설정되지 않았어요.' }, { status: 503 })

    const upstreamHeaders = new Headers()
    const token = headers.get('authorization')
    if (token) upstreamHeaders.set('authorization', token)
    if (request.body) upstreamHeaders.set('content-type', 'application/json')

    try {
      const response = await fetch(base + '/' + path, {
        method,
        headers: upstreamHeaders,
        body: request.body ? await request.text() : undefined,
        redirect: 'error',
        signal: AbortSignal.timeout(13000),
      })
      return new Response(response.body, {
        status: response.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
      })
    } catch {
      return Response.json({ message: '백엔드 서버에 연결할 수 없어요.' }, { status: 502 })
    }
  },
}
