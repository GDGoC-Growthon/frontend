const base = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')
const canUseDemo =
  import.meta.env.DEV ||
  (typeof location !== 'undefined' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname))
export const canSkip = canUseDemo || import.meta.env.VITE_ENABLE_SKIP === 'true'
export const demo =
  canUseDemo &&
  (import.meta.env.MODE === 'test' || new URLSearchParams(location.search).get('demo') === '1')
export const localServer = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(base)

type Tokens = { userId: number; name: string; accessToken: string; refreshToken: string }
type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message)
  }
}

async function send<T>(path: string, method: Method, body?: unknown, token?: string): Promise<T> {
  const headers = new Headers()
  if (token) headers.set('Authorization', 'Bearer ' + token)
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  let response: Response
  try {
    response = await fetch(base + path, {
      method,
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    })
  } catch {
    throw new ApiError('서버에 연결할 수 없어요. 네트워크를 확인해 주세요.', 0)
  }
  const data = await response.json().catch(() => null)
  if (!response.ok)
    throw new ApiError(
      data?.message || '요청을 처리하지 못했어요. (' + response.status + ')',
      response.status,
      data?.errorCode,
    )
  if (!data) throw new ApiError('서버 응답 형식을 확인해 주세요.', response.status)
  return data
}

// One instance per login. Tokens stay in memory, including across concurrent renewals.
export class Client {
  private renewing?: Promise<Tokens>
  constructor(private tokens: Tokens) {}
  get storageKey() {
    return 'pomogo:online:' + base + ':' + this.tokens.userId
  }
  get student() {
    return { id: 'user-' + this.tokens.userId, name: this.tokens.name, userId: this.tokens.userId }
  }
  async request<T>(path: string, method: Method = 'GET', body?: unknown): Promise<T> {
    const previous = this.tokens
    try {
      return await send<T>(path, method, body, previous.accessToken)
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error
      if (previous === this.tokens) {
        this.renewing ??= send<Tokens>('/auth/token', 'POST', {
          refreshToken: previous.refreshToken,
        }).finally(() => {
          this.renewing = undefined
        })
        this.tokens = await this.renewing
      }
      return send<T>(path, method, body, this.tokens.accessToken)
    }
  }
}

export async function authenticate(loginId: string, password: string, name?: string) {
  if (name !== undefined)
    await send('/auth/signup', 'POST', { loginId, password, name: name.trim() })
  try {
    const tokens = await send<Tokens>('/auth/login', 'POST', { loginId, password })
    return new Client(tokens)
  } catch (error) {
    if (name !== undefined)
      throw new ApiError('입학이 승인됐어요. 학생증 검사에서 로그인해 주세요.', 0)
    throw error
  }
}
