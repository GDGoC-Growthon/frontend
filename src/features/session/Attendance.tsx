import { useRef, useState } from 'react'
import { Button } from '../../shared/Button'
import { Modal, Panel } from '../../shared/Modal'
import { clock, demoResponseSeconds, responseSeconds, type ClassroomSession } from './session'

function CopyExercise({
  resume,
  onCancel,
  phrases = ['공부 중 딴짓을 하지 않겠습니다'],
}: {
  resume: () => void
  onCancel?: () => void
  phrases?: string[]
}) {
  const [line, setLine] = useState(0)
  const phrase = phrases[line]
  const [value, setValue] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const [submitting, setSubmitting] = useState(false)
  return (
    <Panel label="벌칙 · 깜지" width={1100} height={560} onCancel={onCancel}>
      <form
        className="px-[46px] pt-[34px]"
        onSubmit={(e) => {
          e.preventDefault()
          if (submitting || value !== phrase) return
          if (line + 1 === phrases.length) {
            setSubmitting(true)
            resume()
          } else {
            input.current?.focus()
            setLine(line + 1)
            setValue('')
          }
        }}
      >
        <label htmlFor="penalty" className="text-muted text-xl">
          흐린 문장을 똑같이 따라 쓰세요 {phrases.length > 1 && line + 1 + ' / ' + phrases.length}
        </label>
        <p className="mt-[26px] flex h-[90px] items-center rounded-lg border-2 px-7 text-[28px] text-[#877966]">
          {phrase}
        </p>
        <div className="relative mt-[26px] h-[90px] rounded-lg border-2 text-[28px]">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 flex items-center px-7 whitespace-pre"
          >
            {value.split('').map((letter, i) => (
              <span key={i} className={letter === phrase[i] ? '' : 'text-alert underline'}>
                {letter}
              </span>
            ))}
          </div>
          <input
            ref={input}
            readOnly={submitting}
            id="penalty"
            className="caret-ink relative size-full px-7 text-transparent"
            maxLength={phrase.length + 10}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onPaste={(e) => e.preventDefault()}
            autoComplete="off"
          />
        </div>
        <Button
          primary
          type="submit"
          className="mx-auto mt-[112px] block h-[70px] w-[320px] text-2xl"
          disabled={submitting || value !== phrase}
        >
          {submitting ? '제출 중…' : line + 1 === phrases.length ? '깜지 완료' : '다음 문장'}
        </Button>
      </form>
      {onCancel && (
        <button
          type="button"
          className="absolute top-2 right-5 rounded-full px-4 py-1 text-lg font-bold"
          onClick={onCancel}
        >
          시연 종료
        </button>
      )}
    </Panel>
  )
}

export function Attendance({
  teacherX,
  session: s,
  name,
  resume,
}: {
  teacherX: number
  session: ClassroomSession
  name: string
  resume: () => void
}) {
  const endDemo = s.attendanceDemo ? resume : undefined
  switch (s.interruption) {
    case 'copy':
      return <CopyExercise resume={resume} phrases={s.penalty?.copySentences} onCancel={endDemo} />
    case 'away':
      return (
        <Modal label="자리 비움">
          <section className="card mb-20 h-[400px] w-[600px] pt-9 text-center">
            <h2 className="text-[40px] font-bold">자리 비움</h2>
            <p className="text-muted mt-5 text-xl">남은 시간</p>
            <p className="text-[72px] font-bold tabular-nums">{clock(300 - s.pausedFor)}</p>
            <p className="text-muted mt-6 text-lg">시간 멈춤 · 검사 면제</p>
            <Button primary className="mt-7 h-[70px] w-[300px] text-2xl" onClick={resume}>
              돌아왔어요
            </Button>
          </section>
        </Modal>
      )
    case 'late':
      return (
        <Modal label="자리 비움 5분 초과">
          <div className="card mb-20 h-[200px] w-[500px] pt-[46px] text-center text-[20px]">
            <p className="mb-[22px] text-[48px] font-bold text-[#cb543f]">경고 +1</p>자리 비움 5분
            초과
          </div>
        </Modal>
      )
    case 'caught':
    case 'warning':
    case 'rollCall': {
      const roll = s.interruption === 'rollCall'
      const caught = s.interruption === 'caught'
      const width = roll ? 610 : caught ? 411 : 396
      const flip = teacherX + 57 + width > 1900
      return (
        <Modal label="출석 확인" onCancel={endDemo} tone={caught ? 'clear' : undefined}>
          <div
            className="absolute top-[373px] grid place-items-center text-[36px] font-bold"
            style={{
              width,
              left: flip ? teacherX - width - 57 : teacherX + 57,
              height: roll ? 152 : caught ? 126 : 123,
            }}
          >
            <img
              className={`absolute size-full ${flip ? '-scale-x-100' : ''}`}
              alt=""
              src={roll ? '/art/roll-call.svg' : caught ? '/art/caught.svg' : '/art/speech.svg'}
            />
            <p
              className={`relative pt-3 text-center ${flip ? 'pr-7' : 'pl-7'}`}
              style={{ fontSize: roll ? Math.min(36, 520 / (name.length + 12)) : 36 }}
            >
              &quot;
              {roll
                ? name + ', 너 딴짓 하는거 아니지?'
                : caught
                  ? '어디 갔다 왔어?'
                  : '알림 못 봤어?'}
              &quot;
            </p>
          </div>
          {roll && (s.attendanceDemo || s.replyBy) && (
            <p className="bg-paper absolute top-[550px] rounded-full px-6 py-2 text-[22px] font-bold tabular-nums">
              응답 시간{' '}
              {Math.max(
                0,
                (s.attendanceDemo ? demoResponseSeconds : responseSeconds) - s.pausedFor,
              )}
              초
            </p>
          )}
          {roll ? (
            <Button
              primary
              onClick={resume}
              className="absolute top-[620px] h-[80px] w-[300px] text-[30px]"
            >
              네!
            </Button>
          ) : (
            !caught && (
              <div className="text-paper absolute top-[599px] grid h-[70px] w-[260px] place-items-center rounded-full bg-[#cb543f] text-[28px] font-bold">
                경고
              </div>
            )
          )}
        </Modal>
      )
    }
    default:
      return null
  }
}
