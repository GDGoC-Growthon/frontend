import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enroll, login, validate } from './accounts'

const form = { name: '김뽀모', id: 'pomogo01', password: 'School1!' }
beforeEach(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  })
})
afterEach(() => vi.unstubAllGlobals())

it('올바른 신청서만 접수하고 같은 아이디를 두 번 받지 않는다', async () => {
  expect(validate({ ...form, id: 'B@D' }).id).toBeTruthy()
  expect(validate({ ...form, name: ' ' }).name).toBeTruthy()
  expect(await enroll(form)).toEqual({ id: form.id, name: form.name })
  expect(validate(form).id).toContain('이미 있는')
  expect(localStorage.getItem('ppomogo:account:' + form.id)).not.toContain(form.password)
  expect(await login('missing', form.password)).toBe('id')
  expect(await login(form.id, 'wrong')).toBe('password')
  expect(await login(form.id, form.password)).toEqual({ id: form.id, name: form.name })
})
it.each(['1234567!', 'a1234567', 'Abcd!123456789012', ' abc123!', 'abcd123한'])(
  '잘못된 비밀번호 %s 를 거부한다',
  (password) => {
    expect(validate({ ...form, password }).password).toBeTruthy()
  },
)
