import { useEffect, useEffectEvent, useState } from 'react'
import { Button } from '../../shared/Button'
import { Modal } from '../../shared/Modal'
import { NotificationTest } from '../schedule/NotificationTest'
import { NotificationGuide } from '../schedule/Setup'
import { requestAlerts } from '../session/notifications'
import { studyTime } from '../session/session'
import {
  challenges,
  earned,
  progress,
  ranking,
  rankingDeadline,
  total,
  type RecordBook,
} from './records'
import { Award } from './Report'

type Props = { book: RecordBook; date: string }
type BoardProps = Props & {
  onMonthChange?: () => void
  close: () => void
  change: (patch: Partial<Pick<RecordBook, 'title' | 'pinned'>>) => void
  toast: string
  enable: () => void
}
export function Pinned({ book, date }: Props) {
  const id = book.pinned
  if (id === undefined || !book.participates) return null
  const timed = challenges[id][3] === '시간'
  if (book.received && !timed)
    return (
      <aside className="card absolute top-5 right-5 w-[340px] px-4 py-3 text-[15px] font-bold">
        고정한 도전과제<p className="mt-1 text-[19px]">{challenges[id][1]}</p>
        <p className="text-muted mt-2">{challenges[id][2]}</p>
      </aside>
    )
  const [count, goal] = progress(book, date, id === 5 && ranking(book, date)[0]?.id === book.id)[id]
  const value = timed ? total(book) / 3600 : count
  const label = timed ? studyTime(total(book)) : count
  return (
    <aside className="card absolute top-5 right-5 h-[120px] w-[340px] px-4 py-3 text-[15px] font-bold">
      고정한 도전과제
      <p className="mt-1 text-[19px]">{challenges[id][1]}</p>
      <div className="text-muted mt-4 flex items-center justify-between gap-2">
        <progress
          aria-label={challenges[id][1]}
          className="accent-pine h-3 min-w-0 flex-1"
          aria-valuetext={timed ? String(label) + ' / ' + goal + '시간' : undefined}
          max={goal}
          value={value}
        />
        <span>
          {label} / {goal}
          {challenges[id][3]}
        </span>
      </div>
    </aside>
  )
}

function Rankings({ book, onMonthChange }: Pick<BoardProps, 'book' | 'onMonthChange'>) {
  const [deadline, setDeadline] = useState(() => rankingDeadline(Date.now()))
  const refresh = useEffectEvent((newMonth: number) => {
    // The first response at midnight can still contain the previous month's ranks.
    if (
      book.participates &&
      (newMonth !== deadline.month ||
        (book.rankingMonth !== undefined && book.rankingMonth !== newMonth))
    )
      onMonthChange?.()
  })
  const { month } = deadline
  useEffect(() => {
    let timer: number
    function schedule() {
      // Run just past the minute boundary so 23:59 switches to the final-minute label.
      timer = window.setTimeout(update, 60_001 - (Date.now() % 60_000))
    }
    function update() {
      window.clearTimeout(timer)
      const next = rankingDeadline(Date.now())
      setDeadline(next)
      refresh(next.month)
      schedule()
    }
    schedule()
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  const pending = book.rankingMonth !== undefined && book.rankingMonth !== month
  const rows = book.participates && !pending ? ranking(book, deadline.date) : []
  const index = rows.findIndex((row) => row.id === book.id)
  const own = book.participates && !pending ? (book.ownRank ?? rows[index]) : undefined
  const rank = own?.rank ?? (index >= 0 ? index + 1 : undefined)
  return (
    <section className="h-full w-[740px] rounded-xl border-2 px-7 pt-[22px]">
      <header className="mb-5 flex h-9 items-center justify-between">
        <h3 className="text-[24px] font-bold">이달의 공부왕 · {month}월</h3>
        {book.participates && (
          <span className="ranking-deadline" data-tone={deadline.tone}>
            {pending ? '새 순위 집계 중' : deadline.label}
          </span>
        )}
      </header>
      {Array.from({ length: 7 }, (_, i) => {
        const row = rows[i]
        const title = row?.id === book.id ? book.title : row?.title
        return (
          <div
            key={i}
            className="mb-3 flex h-[66px] items-center rounded-lg border-2 px-5 text-[19px] font-bold"
            style={{
              background: ['#ffdc80', '#d7dfe6', '#e8b188'][i] ?? (i % 2 ? '#f6ebd5' : '#fffbf0'),
            }}
          >
            <span className="w-[50px] text-2xl">{row?.rank ?? i + 1}</span>
            <span className="w-[134px] truncate">{row?.name ?? '—'}</span>
            {title !== undefined && (
              <span className="text-muted text-[16px]">〈{challenges[title][1]}〉</span>
            )}
            <span className="ml-auto text-lg">{row ? studyTime(row.score) : '—'}</span>
          </div>
        )
      })}
      <div className="border-ink bg-pine text-paper mt-8 flex h-[70px] items-center gap-7 rounded-[10px] border-2 px-5 text-[19px] font-bold">
        내 순위 <strong className="text-[26px]">{rank ? rank + '위' : '—'}</strong>
        <span className="max-w-[160px] truncate">{book.name}</span>
        {book.title !== undefined && (
          <span className="text-base">〈{challenges[book.title][1]}〉</span>
        )}
        <span className="ml-auto text-[17px]">{own ? studyTime(own.score) : '—'}</span>
      </div>
    </section>
  )
}

export function Board({ book, date, close, change, enable, toast, onMonthChange }: BoardProps) {
  const [received, filter] = useState(false)
  const [permissionStep, setPermissionStep] = useState<'idle' | 'pending' | 'blocked' | 'test'>(
    'idle',
  )
  const [shake, setShake] = useState(0)
  const locked = !book.participates
  const awards = earned(book, date)
  async function ask() {
    setPermissionStep('pending')
    const permission = await requestAlerts()
    if (permission === 'granted') {
      enable()
      setPermissionStep('idle')
    } else setPermissionStep(permission === 'denied' ? 'blocked' : 'idle')
  }
  return (
    <>
      <Modal label="게시판" onCancel={close}>
        <div className="card relative h-[940px] w-[1600px] px-[46px] pt-[22px]">
          <header className="mb-8 flex items-center justify-between">
            <h2 className="text-[36px] font-bold">게시판</h2>
            <Button
              className="mr-auto ml-7 flex h-[48px] items-center gap-2 px-5 text-lg"
              disabled={permissionStep === 'pending'}
              onClick={() => setPermissionStep('test')}
            >
              <img src="/art/bell.svg" className="size-5" alt="" />
              알림 테스트
            </Button>
            <Button
              className={`h-[52px] w-[200px] text-lg ${book.pinned !== undefined && !locked ? 'mr-[180px]' : ''}`}
              onClick={close}
            >
              ◀ 쉬는 시간
            </Button>
          </header>
          <div
            aria-hidden={locked}
            inert={locked}
            className={`flex h-[780px] gap-[30px] ${locked ? 'board-locked' : ''}`}
          >
            <Rankings book={book} onMonthChange={onMonthChange} />
            <section className="w-[730px] rounded-xl border-2 px-7 pt-[15px]">
              <header className="mb-5 flex items-center gap-2.5">
                <h3 className="mr-auto text-2xl font-bold">도전과제</h3>
                {['전체', '받은 것'].map((label, i) => (
                  <Button
                    key={label}
                    primary={received === !!i}
                    aria-pressed={received === !!i}
                    className="h-10 w-[90px] text-[17px]"
                    onClick={() => filter(!!i)}
                  >
                    {label}
                  </Button>
                ))}
              </header>
              <div
                key={String(received)}
                className="challenge-list h-[680px] w-[686px] overflow-y-auto py-1"
              >
                {received && !awards.length && (
                  <p className="text-muted mt-28 text-center text-xl">받은 상장이 없어요</p>
                )}
                {challenges.map(([award, title, description], id) => {
                  const has = awards.includes(id)
                  if ((received && !has) || (!book.received && id >= 6)) return null
                  const selected = has ? book.title === id : book.pinned === id
                  const label = has
                    ? selected
                      ? book.received
                        ? '장착 중'
                        : '해제'
                      : '달기'
                    : selected
                      ? '고정됨'
                      : '고정'
                  return (
                    <article className="mb-4 flex w-[640px] gap-[14px]" key={award + id}>
                      <Award id={id} earned={has} />
                      <div className="flex grow items-center justify-between rounded-xl border-2 px-[22px]">
                        <div>
                          <h4 className="mb-4 text-[24px] font-bold">{title}</h4>
                          <p className="text-[16px]">{description}</p>
                        </div>
                        <Button
                          primary={selected}
                          disabled={!!book.received && selected && has}
                          aria-label={title + ' ' + label}
                          aria-pressed={selected}
                          className="h-11 w-[104px] rounded-full border-2 text-[18px]"
                          onClick={() =>
                            change({ [has ? 'title' : 'pinned']: selected ? undefined : id })
                          }
                        >
                          {label}
                        </Button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          </div>
          {locked && (
            <>
              <button
                aria-label="잠긴 게시판"
                onClick={() => setShake((s) => s + 1)}
                className="absolute inset-x-[46px] top-[106px] h-[740px]"
              >
                {[296, 910].map((left) => (
                  <img
                    key={left}
                    className="absolute top-7 w-5"
                    style={{ left }}
                    src="/art/lock.svg"
                    alt=""
                  />
                ))}
              </button>
              <div
                key={shake}
                className={`bg-pine absolute inset-x-0 bottom-3 mx-auto flex h-[72px] w-[800px] items-center gap-4 rounded-2xl border-[3px] px-4 text-[19px] font-medium ${shake ? 'shake' : ''}`}
              >
                <img src="/art/bell-light.svg" width="26" alt="" />
                <span className="text-paper mr-auto">
                  알림을 켜면 공부왕 랭킹과 도전과제에 참여할 수 있어요
                </span>
                <Button
                  disabled={permissionStep === 'pending'}
                  className="h-[52px] w-[196px] text-base"
                  onClick={() => void ask()}
                >
                  {permissionStep === 'pending' ? '알림 응답 대기 중' : '알림 켜고 도전하기'}
                </Button>
              </div>
            </>
          )}
        </div>
        <Pinned book={book} date={date} />
        {toast && (
          <p
            role="status"
            className="bg-pine text-paper absolute top-[450px] left-[660px] flex h-20 w-[600px] items-center gap-[22px] rounded-full pl-10 text-[26px] font-bold"
          >
            <img src="/art/bell-light.svg" width="28" alt="" />
            {toast}
          </p>
        )}
      </Modal>
      {permissionStep === 'test' && (
        <NotificationTest overBoard close={() => setPermissionStep('idle')} onEnabled={enable} />
      )}
      {permissionStep === 'blocked' && locked && (
        <NotificationGuide
          overBoard
          blocked
          close={() => setPermissionStep('idle')}
          allow={() => void ask()}
        />
      )}
    </>
  )
}
