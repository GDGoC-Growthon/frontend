import { canSkip, type Client } from '../api/client'
import { SchoolServer } from '../api/school'
import { OnlineSchool } from './OnlineSchool'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Student } from '../features/admission/accounts'
import { Classroom } from '../features/classroom/Classroom'
import { Controls } from '../features/classroom/Controls'
import { Board, Pinned } from '../features/records/Board'
import { GoalForm } from '../features/records/GoalForm'
import { Report } from '../features/records/Report'
import { load, total } from '../features/records/records'
import { useRecordBook } from '../features/records/useRecordBook'
import { Setup } from '../features/schedule/Setup'
import { TimetableDialog } from '../features/schedule/Timetable'
import { Choices, Quit } from '../features/session/Choices'
import { notificationsEnabled } from '../features/session/notifications'
import { enableSound } from '../features/session/sound'
import { useSession } from '../features/session/useSession'

const alertMessage = '알림이 켜졌어요'
type Dialog = 'board' | 'goal' | 'timetable' | 'quit'
type SchoolProps = { student: Student; exit: () => void }
export function School({ client, ...props }: SchoolProps & { client?: Client }) {
  if (client)
    return (
      <OnlineSchool client={client} exit={props.exit}>
        {(server) => <SchoolView {...props} server={server} />}
      </OnlineSchool>
    )
  return <SchoolView {...props} />
}
function SchoolView({ student, exit, server }: SchoolProps & { server?: SchoolServer }) {
  const remote = server?.snapshot()
  const [initial] = useState(() => remote?.book ?? load(student))
  const [localComputer, setComputer] = useState(false)
  const computer = remote?.pendingComputer ?? remote?.computer ?? localComputer
  const [alerts, setAlerts] = useState(notificationsEnabled)
  const [toast, setToast] = useState('')
  const toastTimer = useRef<number>(0)
  const {
    session: s,
    dispatch,
    noticeFailed,
    dismissNoticeError,
  } = useSession(student.name, computer, initial.streak, server)
  const [overlay, setOverlay] = useState<{
    dialog: Dialog
    phase: typeof s.phase
    period: number
  }>()
  const modal =
    overlay?.phase === s.phase && overlay.period === s.completed && !s.interruption
      ? overlay.dialog
      : undefined
  const local = useRecordBook(initial, s, alerts)
  const { book, date } = remote ?? local
  const change = server?.change ?? local.change
  useEffect(() => {
    server?.syncAlerts(alerts)
  }, [alerts, server])
  const day = book.days[date]
  const scene = s.phase === 'early' && s.earlyFrom ? { ...s, phase: s.earlyFrom } : s
  const refresh = useEffectEvent(() => {
    const enabled = notificationsEnabled()
    if (enabled && !alerts && modal === 'board') announce(alertMessage)
    setAlerts(enabled)
  })
  useEffect(() => {
    const onPermissionChange = () => refresh()
    let status: PermissionStatus | undefined
    let disposed = false
    navigator.permissions
      ?.query({ name: 'notifications' })
      .then((result) => {
        if (disposed) return
        status = result
        status.addEventListener('change', onPermissionChange)
      })
      .catch(() => {
        /* Some browsers only support a focus check. */
      })
    window.addEventListener('focus', onPermissionChange)
    return () => {
      disposed = true
      status?.removeEventListener('change', onPermissionChange)
      window.removeEventListener('focus', onPermissionChange)
      clearTimeout(toastTimer.current)
    }
  }, [])
  function open(dialog: Dialog) {
    if (dialog === 'board' || dialog === 'timetable') server?.refresh(dialog)
    setOverlay({ dialog, phase: s.phase, period: s.completed })
  }
  function cancel() {
    setOverlay(undefined)
  }
  function announce(message: string) {
    setToast(message)
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2300)
  }
  function toggle() {
    announce(computer ? '필기공부 모드: 화면 이탈 검사' : '컴퓨터 공부 모드: 랜덤 호명 검사')
    if (server) server.toggle(!computer)
    else setComputer(!computer)
  }
  return (
    <Classroom
      resume={() =>
        dispatch(
          s.interruption === 'rollCall' ? { type: 'reply', at: Date.now() } : { type: 'resume' },
        )
      }
      s={scene}
      canWalk={s.phase === 'break' && !modal}
      todayPeriods={day.periods}
      book={book}
      open={open}
    >
      {s.phase === 'setup' && (
        <Setup
          start={(minutes) => {
            enableSound()
            setAlerts(notificationsEnabled())
            server?.syncAlerts(notificationsEnabled())
            dispatch({ type: 'start', minutes })
          }}
        />
      )}
      {['class', 'early', 'break', 'finished', 'lunch', 'extra'].includes(s.phase) && (
        <>
          <Controls
            session={scene}
            computer={computer}
            changingMode={remote?.pendingComputer !== undefined}
            toggle={toggle}
            leave={() => dispatch({ type: 'leave' })}
            quit={() => open('quit')}
          />
          {modal !== 'board' && <Pinned book={book} date={date} />}
        </>
      )}
      {canSkip &&
        !remote?.call &&
        !modal &&
        !s.interruption &&
        (s.phase === 'class' || s.phase === 'break') && (
          <button
            type="button"
            className="border-ink bg-pine text-paper absolute top-8 left-8 h-16 rounded-full border-[3px] px-6 text-[23px] font-bold shadow-[0_4px_0_#352924]"
            onClick={() => dispatch({ type: 'skip', phase: s.phase })}
          >
            {s.phase === 'class' ? '수업 넘기기' : '휴식 넘기기'}
          </button>
        )}
      {toast && toast !== alertMessage && s.phase === 'class' && !modal && (
        <p
          role="status"
          className={`absolute inset-x-[680px] top-6 grid h-[70px] place-items-center rounded-full bg-[#ffd36b] text-[24px] font-bold ${computer ? 'border-4 text-[#35261e]' : 'text-paper'}`}
        >
          {toast}
        </p>
      )}
      {noticeFailed && s.phase === 'class' && !s.interruption && !modal && (
        <aside
          role="alert"
          className="card absolute inset-x-[480px] bottom-8 flex items-center justify-between gap-4 px-6 py-4 text-xl"
        >
          <span>시스템 알림을 보내지 못했어요. 쉬는 시간에 게시판에서 알림을 테스트해 주세요.</span>
          <button className="shrink-0 px-3 py-2 font-bold underline" onClick={dismissNoticeError}>
            닫기
          </button>
        </aside>
      )}
      <Choices session={s} name={student.name} dispatch={dispatch} />
      {modal === 'quit' && (
        <Quit
          optional={s.optional}
          cancel={cancel}
          confirm={() => dispatch({ type: 'go', phase: s.optional ? 'closing' : 'early' })}
        />
      )}
      {modal === 'goal' && (
        <GoalForm
          goal={book.goal}
          cancel={cancel}
          save={(goal, invalid) => {
            if (server) return server.change({ goal }, cancel, invalid)
            change({ goal })
            cancel()
          }}
        />
      )}
      {modal === 'timetable' && (
        <TimetableDialog session={s} today={day.seconds} total={total(book)} onCancel={cancel} />
      )}
      {modal === 'board' && (
        <Board
          onMonthChange={() => server?.refresh('board')}
          toast={toast === alertMessage ? toast : ''}
          book={book}
          date={date}
          close={cancel}
          change={change}
          enable={() => {
            setAlerts(true)
            announce(alertMessage)
          }}
        />
      )}
      {(s.phase === 'early' || s.phase === 'report') && (
        <Report early={s.phase === 'early'} name={student.name} date={date} day={day} exit={exit} />
      )}
    </Classroom>
  )
}
