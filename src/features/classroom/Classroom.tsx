import type { ReactNode } from 'react'
import { DashedBorder } from '../../shared/DashedBorder'
import { Timetable } from '../schedule/Timetable'
import { alarmNumber, breakLength, clock, duration, type Session } from '../session/session'
import { challenges, goalLabel, type RecordBook } from '../records/records'
import './classroom.css'

type Props = {
  s: Session
  book: RecordBook
  todayPeriods: number
  open: (name: 'board' | 'goal' | 'timetable') => void
  children: ReactNode
}
function chalk(s: Session) {
  const current = s.optional ? '자율 교시' : s.completed + s.minutes / 50 + '교시'
  switch (s.phase) {
    case 'setup':
      return
    case 'ready':
      return ['곧 ' + current + ' 시작', clock(duration(s))]
    case 'class':
      return [
        current +
          (s.interruption === 'away' || s.interruption === 'late' ? ' · 자리 비움' : ' · 공부 중'),
        clock(duration(s) - s.elapsed),
      ]
    case 'finished':
      return [(s.optional ? '자율 교시' : s.completed + '교시') + ' · 수업 끝', '00:00']
    case 'break':
      return ['쉬는 시간', clock(breakLength(s) - s.elapsed)]
    case 'lunch':
      return ['점심시간', '00:00']
    case 'meal':
      return ['점심시간 · 지난 시간', clock(s.elapsed)]
    case 'overslept':
      return ['낮잠', '00:00']
    case 'nap':
      return ['낮잠', clock(1200 - s.elapsed)]
    case 'closing':
    case 'report':
      return ['종례']
    default:
      return ['수업 끝', '00:00']
  }
}

function Teacher({ s }: { s: Session }) {
  const ready = s.phase === 'ready'
  const leaving = s.phase === 'finished'
  const soon = s.phase === 'break' && breakLength(s) - s.elapsed <= 30
  if (ready || leaving || soon)
    return (
      <>
        {(ready || leaving) && (
          <div key={s.phase} className={ready ? 'entering' : 'leaving'}>
            {ready && (
              <img className="door-wide absolute inset-0" src="/art/door-wide.svg" alt="" />
            )}
            <img className="door-half absolute inset-0" src="/art/door-half.svg" alt="" />
            <img className="door-open absolute inset-0" src="/art/door.svg" alt="" />
            <div className="walking absolute top-[278px] left-[605px] h-[350px] w-[170px]" />
          </div>
        )}
        {(soon || (ready && s.elapsed === 3) || (leaving && s.elapsed === 0)) && (
          <img
            src="/art/teacher.svg"
            alt="선생님"
            className="absolute top-[290px] left-[1668px] w-[119px]"
          />
        )}
      </>
    )
  if (s.phase === 'class')
    return (
      <img
        src="/art/teacher.svg"
        alt="선생님"
        className={`absolute top-[290px] left-[628px] w-[119px] ${s.interruption ? '' : 'teaching'}`}
      />
    )
  return null
}

export function Classroom({ s, book, todayPeriods, open, children }: Props) {
  const text = chalk(s)
  const [minutes, seconds] = text?.[1]?.split(':') ?? []
  const free = s.phase === 'break' || s.phase === 'meal'
  const closing = s.phase === 'closing' || s.phase === 'report'
  return (
    <div className="font-school">
      <img src="/art/room.svg" className="absolute inset-0" alt="뽀모고 교실" />
      <img className="classroom-flag" alt="태극기" src="/art/taegeukgi.svg" />
      {text && (
        <div className="text-paper absolute top-[187px] left-[555px] w-[810px] text-center font-bold">
          <p className="text-[34px]">{text[0]}</p>
          <p role="timer" className="-mt-[2px] text-[144px] tabular-nums">
            {text[1] && (
              <>
                {minutes}
                <span className="time-divider">:</span>
                {seconds}
              </>
            )}
          </p>
        </div>
      )}

      <div className="absolute top-[186px] left-[280px]">
        <Timetable minutes={s.preset} session={s} compact />
      </div>
      <p className="absolute top-[188px] right-[586px] max-w-[215px] text-right text-[18px] font-bold text-[#ffcf72]">
        {book.goal ? (
          goalLabel(book.goal)
        ) : (
          <span className="text-paper relative inline-block h-10 w-[136px] rounded-full text-center leading-10">
            <DashedBorder radius={20} dash="8 6" />
            목표 · 날짜
          </span>
        )}
      </p>
      {free && (
        <>
          <button
            className="hotspot top-[172px] left-[555px] h-[284px] w-[806px]"
            aria-label="칠판 — 나의 목표"
            onClick={() => open('goal')}
          />
          <button
            className="hotspot top-[172px] left-[264px] h-[284px] w-[280px]"
            aria-label="시간표"
            onClick={() => open('timetable')}
          />
          <button
            className="hotspot top-[172px] left-[1372px] h-[284px] w-[286px]"
            aria-label="게시판"
            onClick={() => open('board')}
          />
        </>
      )}
      <Teacher s={s} />
      {closing ? (
        <img
          className="absolute top-[311px] left-[858px] w-[228px]"
          src="/art/homeroom.svg"
          alt="담임 선생님"
        />
      ) : (
        <img
          className="absolute top-[452px] left-[858px] w-[230px]"
          src="/art/lectern.svg"
          alt=""
        />
      )}
      <img className="pointer-events-none absolute inset-0" src="/art/desks.svg" alt="" />
      <p className="absolute top-[632px] left-[807px] w-[120px] truncate text-center text-[16px] font-bold">
        {book.name}
      </p>
      {book.title !== undefined && (
        <div className="text-ink absolute top-[589px] left-[805px] grid h-8 w-[124px] place-items-center rounded-lg border-2 bg-[#ffcf72] py-1 text-center text-[15px] font-bold">
          {challenges[book.title][1]}
        </div>
      )}
      {s.phase === 'ready' && !book.participates && (
        <img className="absolute inset-0" src="/art/muted.svg" alt="알림 꺼짐" />
      )}

      {s.phase === 'finished' && s.elapsed >= 2 && (
        <>
          <img className="absolute inset-0" src="/art/stars.svg" alt="" />
          <p
            role="status"
            className="card absolute top-[440px] left-[610px] grid h-[140px] w-[700px] place-items-center rounded-full border-[5px] bg-[#ffd36b] text-[52px] font-bold"
          >
            +{s.minutes / 50}교시 완료!
          </p>
        </>
      )}
      {s.phase === 'closing' && (
        <p className="card absolute top-[280px] left-[1060px] px-12 py-8 text-4xl font-bold">
          오늘 {todayPeriods}교시나 했네!
        </p>
      )}
      {s.phase === 'nap' && !alarmNumber(s) && <div className="sr-only">20분 낮잠</div>}
      {children}
    </div>
  )
}
