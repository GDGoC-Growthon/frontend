import { useEffect, useState } from 'react'
import { ApiError, authenticate, canUseDemo, demo, type Client } from '../../api/client'
import { Button } from '../../shared/Button'
import { Modal } from '../../shared/Modal'
import { enroll, login, validate, type Application, type Student } from './accounts'
import './admission.css'

type Entry = { student: Student; client?: Client }
type Props = { onEnter: (entry: Entry) => void }
type Step = 'gate' | 'login' | 'application'

export function Admission({ onEnter }: Props) {
  const [step, setStep] = useState<Step>('gate')
  const [entry, setStudent] = useState<Entry>()
  if (entry) return <Stairs entry={entry} onEnter={onEnter} />
  return (
    <>
      <img className="size-full" src="/art/gate.svg" alt="벚나무가 핀 뽀모고등학교 정문" />

      <div aria-hidden className="pointer-events-none absolute inset-0">
        {Array.from({ length: 18 }, (_, i) => (
          <img
            key={i}
            src="/art/petal.svg"
            alt=""
            className="petal"
            style={{
              left: (i % 2 ? 1480 : 0) + ((i * 157) % 410),
              animationDelay: -i * 1.37 + 's',
              animationDuration: 7 + (i % 5) + 's',
            }}
          />
        ))}
      </div>
      {canUseDemo && step === 'gate' && (
        <a
          className="bg-paper absolute top-8 left-8 rounded-full border-2 px-5 py-3 text-xl font-bold"
          aria-label={demo ? '데모 중 · 서버로 전환' : '로컬 데모'}
          href={demo ? '?' : '?demo=1'}
        >
          {demo ? '데모 중 · 서버로 전환' : '로컬 데모'}
          {!demo && <span className="ml-3 text-lg font-medium">수업·휴식 넘기기 가능</span>}
        </a>
      )}
      {step === 'gate' && (
        <>
          {' '}
          <h1 className="sr-only">뽀모고</h1>
          <button
            onClick={() => setStep('login')}
            className="absolute top-[899px] left-[760px] drop-shadow-[2px_4px_0_#2e1f14bf]"
          >
            <img src="/art/enter.svg" width="400" alt="등교하기" />
          </button>
        </>
      )}
      {step === 'login' && (
        <Login
          onEnter={setStudent}
          back={() => setStep('gate')}
          apply={() => setStep('application')}
        />
      )}
      {step === 'application' && (
        <ApplicationForm onEnter={setStudent} back={() => setStep('login')} />
      )}
    </>
  )
}

const loginFields = [
  {
    key: 'id',
    label: '아이디',
    hint: '가입할 때 사용한 아이디를 입력해 주세요.',
    error: '없는 아이디입니다',
  },
  {
    key: 'password',
    label: '비밀번호',
    hint: '영문 대소문자를 구분해 주세요.',
    error: '비밀번호가 틀렸습니다',
  },
] as const
const storageError =
  '이 브라우저에서 저장할 수 없어요. localhost 또는 HTTPS로 접속하고 사이트 저장 권한을 확인해 주세요.'

function Login({ onEnter, back, apply }: Props & { back: () => void; apply: () => void }) {
  const [form, setForm] = useState({ id: '', password: '' })
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  async function submit() {
    setBusy(true)
    try {
      if (!demo) {
        const client = await authenticate(form.id, form.password)
        onEnter({ student: client.student, client })
        return
      }
      const result = await login(form.id, form.password)
      if (typeof result === 'string') {
        setError(result)
        setForm({ ...form, password: '' })
      } else onEnter({ student: result })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : storageError)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal label="학생증 검사" onCancel={busy ? undefined : back}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        className="card h-[508px] w-[520px] overflow-hidden"
      >
        <h2 className="bg-pine text-paper grid h-[68px] place-items-center text-[28px] font-bold">
          학생증 · 뽀모고등학교
        </h2>
        <div className="px-9 pt-7">
          {loginFields.map(({ key, label, hint, error: message }) => (
            <label key={key} className="block h-[130px] text-[20px] font-bold">
              {label}
              <input
                className="field my-2 block h-14 w-full font-normal"
                autoComplete={key === 'id' ? 'username' : 'current-password'}
                type={key === 'id' ? 'text' : 'password'}
                value={form[key]}
                aria-invalid={error === key}
                onChange={(e) => {
                  setForm({ ...form, [key]: e.target.value })
                  setError(undefined)
                }}
              />
              <span
                className={`-mt-1 ml-1 block text-[18px] font-bold ${error === key ? 'text-[#d9443a]' : 'text-[#526352]'}`}
              >
                {error === key ? message : hint}
              </span>
            </label>
          ))}
          <div className="-mt-2 flex justify-end">
            <Button disabled={busy} onClick={apply} className="h-[38px] w-[140px] text-[16px]">
              신입생이에요
            </Button>
          </div>
          <Button
            type="submit"
            className="mt-[14px] h-16 w-full text-[24px]"
            primary
            disabled={busy || !form.id || !form.password}
          >
            확인
          </Button>
        </div>
      </form>
      {error && error !== 'password' && error !== 'id' && (
        <p role="alert" className="bg-paper text-alert absolute top-[820px] p-4 text-xl">
          {error}
        </p>
      )}
    </Modal>
  )
}

const fields = [
  ['name', '성명', '한글·영문, 2~8자', 'name'],
  ['id', '아이디', '영문 소문자와 숫자 사용 · 4~20자', 'username'],
  ['password', '비밀번호', '8~16자 · 영문, 숫자, 특수문자 조합', 'new-password'],
] as const

function ApplicationForm({ back, onEnter }: Props & { back: () => void }) {
  const [form, setForm] = useState<Application>({ name: '', id: '', password: '' })
  const [touched, setTouched] = useState<Partial<Record<keyof Application, boolean>>>({})
  const [status, setStatus] = useState<'idle' | 'saving' | 'error' | 'approved'>('idle')
  const [message, setMessage] = useState('')
  const errors = status === 'approved' ? { name: '', id: '', password: '' } : validate(form)
  async function submit() {
    setStatus('saving')
    try {
      const client = demo ? undefined : await authenticate(form.id, form.password, form.name)
      const result = client ? client.student : await enroll(form)
      if (!result) {
        setStatus('idle')
        return
      }
      setStatus('approved')
      window.setTimeout(() => onEnter({ student: result, client }), 900)
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : storageError)
      setStatus('error')
    }
  }
  const busy = status === 'approved' || status === 'saving'
  return (
    <Modal label="입학 신청서" onCancel={busy ? undefined : back}>
      <form
        className="absolute inset-0"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <img className="size-full" src="/art/application.svg" alt="입학신청서" />
        <button
          disabled={busy}
          type="button"
          onClick={back}
          className="absolute top-14 left-[60px]"
        >
          <img width="72" src="/art/back.svg" alt="뒤로가기" />
        </button>
        {fields.map(([key, label, hint, autoComplete], i) => {
          const error = touched[key] && errors[key]
          return (
            <label
              key={key}
              className="absolute left-[726px] w-[616px]"
              style={{ top: 417 + i * 128 }}
            >
              <input
                aria-label={label}
                autoComplete={autoComplete}
                disabled={busy}
                aria-invalid={!!error}
                className="field h-[62px] w-full pr-16 font-normal"
                type={key === 'password' ? 'password' : 'text'}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                onFocus={() => setTouched({ ...touched, [key]: false })}
                onBlur={() => setTouched({ ...touched, [key]: true })}
              />
              {!errors[key] && (
                <span
                  aria-label="입력 확인"
                  className="border-ink absolute top-3 right-4 size-[38px] rounded-full border-[3px]"
                />
              )}
              <span
                className={`block pt-2 pl-1 text-[17px] font-bold ${error ? 'text-[#d9443a]' : 'text-[#526352]'}`}
              >
                {error || hint}
              </span>
            </label>
          )
        })}
        {status === 'error' && (
          <p
            role="alert"
            className="bg-paper text-alert absolute top-[800px] left-[550px] p-4 text-xl"
          >
            {message}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || Object.values(errors).some(Boolean)}
          className="bg-pine text-paper border-ink absolute top-[247px] left-[1247px] size-[110px] rounded-full border-2 text-[28px] font-bold disabled:bg-[#f6ebd5] disabled:text-[#877966]"
        >
          {status === 'approved' ? (
            <img
              className="stamp absolute -inset-[5px] w-[116px] max-w-none"
              src="/art/stamp.svg"
              alt="입학 승인"
            />
          ) : (
            '제출'
          )}
        </button>
      </form>
    </Modal>
  )
}

function Stairs({ entry, onEnter }: Props & { entry: Entry }) {
  useEffect(() => {
    const timer = setTimeout(() => onEnter(entry), 2400)
    return () => clearTimeout(timer)
  }, [onEnter, entry])
  return (
    <div className="grid size-full place-items-center bg-black">
      {Array.from({ length: 8 }, (_, i) => (
        <img
          className="stair absolute inset-0 size-full"
          key={i}
          style={{ animationDelay: i * 150 + 'ms' }}
          src={`/art/stairs-${i}.svg`}
          alt=""
        />
      ))}
      <p
        role="status"
        className="font-school absolute top-[922px] text-[40px] font-bold text-[#fffae9]"
      >
        로딩 중...
      </p>
    </div>
  )
}
