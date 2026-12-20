import { demo } from '../../api/client'
export type Student = { id: string; name: string; userId?: number }
export type Application = Student & { password: string }
type Account = Student & { salt: number[]; verifier: number[] }

const key = (id: string) => 'ppomogo:account:' + id
function duplicate(id: string) {
  try {
    return !!localStorage.getItem(key(id))
  } catch {
    return false
  }
}

export function validate({ name, id, password }: Application) {
  return {
    name: /^[가-힣a-zA-Z]{2,8}$/.test(name.trim()) ? '' : '한글·영문으로 2~8자를 입력해 주세요.',
    id: !/^[a-z0-9]{4,20}$/.test(id)
      ? '영문 소문자와 숫자만 사용해 주세요. (4~20자)'
      : demo && duplicate(id)
        ? '이미 있는 아이디입니다. 다른 아이디를 입력해 주세요.'
        : '',
    password: /^(?=.*[a-zA-Z])(?=.*\d)(?=.*[!-/:-@[-`{-~])\S{8,16}$/.test(password)
      ? ''
      : '조건 불일치 · 8~16자 · 영문, 숫자, 특수문자 조합',
  }
}

// Local demo only. Never store the password or use this as server authorization.
async function derive(password: string, salt: number[]) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(salt), iterations: 600000 },
    material,
    256,
  )
  return Array.from(new Uint8Array(bits))
}
export async function enroll(form: Application) {
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)))
  const verifier = await derive(form.password, salt)
  if (Object.values(validate(form)).some(Boolean)) return null
  const student = { id: form.id, name: form.name.trim() }
  localStorage.setItem(key(form.id), JSON.stringify({ ...student, salt, verifier }))
  return student
}

export async function login(id: string, password: string) {
  const raw = localStorage.getItem(key(id))
  if (!raw) return 'id'
  const account: Account = JSON.parse(raw)
  const verifier = await derive(password, account.salt)
  if (!verifier.every((value, i) => account.verifier[i] === value)) return 'password'
  return { id, name: account.name }
}
