import { Button } from '../../shared/Button'
import { Panel } from '../../shared/Modal'
import { studyTime, type Minutes, type Session } from '../session/session'

interface Props {
  minutes?: Minutes
  session?: Session
  compact?: boolean
}

export function Timetable({ minutes, session, compact = false }: Props) {
  const short = minutes === 25
  const count = short ? 8 : 4
  const active = session
    ? (session.completed * count) / 2 - (session.phase === 'break' ? 1 : 0)
    : -1
  const past = session?.optional || session?.completed === 2
  const rowHeight = compact ? (short ? 20 : 36) : short ? 38 : 66
  return (
    <div
      className={
        compact
          ? 'border-ink bg-paper h-[256px] w-[248px] rounded-[3px] border-[3px] px-2 shadow-[3px_3px_0_#654b37]'
          : 'border-ink bg-paper h-[500px] w-[500px] rounded border-[6px] px-[18px]'
      }
    >
      <div
        className={`border-line relative grid place-items-center border-b-2 font-bold ${compact ? 'h-[34px] text-[22px]' : 'h-[60px] text-[28px]'}`}
      >
        {compact && (
          <>
            <i className="border-ink absolute top-1 left-0 size-2.5 rounded-full border bg-[#75abc7]" />
            <i className="border-ink absolute top-1 right-0 size-2.5 rounded-full border bg-[#ed7960]" />
          </>
        )}
        시간표
      </div>
      {minutes && (
        <>
          <div className={compact ? 'mt-1' : 'mt-3'}>
            {Array.from({ length: count }, (_, i) => {
              const rest = i % 2 === 1
              const highlight =
                past || i < active
                  ? 'bg-[#f6ebd5]'
                  : i === active
                    ? compact
                      ? 'bg-[#ffe4df]'
                      : 'bg-pine text-paper'
                    : ''
              return (
                <div
                  key={i}
                  style={{
                    height: rowHeight,
                    fontSize: compact
                      ? short
                        ? 12
                        : rest
                          ? 13
                          : 16
                      : short
                        ? rest
                          ? 15
                          : 18
                        : rest
                          ? 19
                          : 24,
                  }}
                  className={`border-line relative flex items-center justify-between border-b px-4 ${compact && !rest ? 'font-bold' : 'font-medium'} ${highlight}`}
                >
                  {compact && i === active && !past && (
                    <i className="absolute left-1.5 size-1.5 rounded-full bg-[#cb543f]" />
                  )}
                  <span>{rest ? '쉬는 시간' : ((i / 2 + 1) * minutes) / 50 + '교시'}</span>
                  <span className={rest ? 'font-normal' : ''}>
                    {rest ? minutes / 5 + '분' : '공부 ' + minutes + '분'}
                  </span>
                </div>
              )
            })}
          </div>
          <div
            style={{ height: compact ? (short ? 38 : 52) : short ? 84 : 124 }}
            className={`border-ink grid place-items-center rounded border-2 border-dashed font-bold ${compact ? 'mt-2 text-[16px]' : 'mt-[14px] border-[3px] text-[24px]'} ${session?.optional ? 'bg-pine text-paper' : ''}`}
          >
            자율
          </div>
        </>
      )}
    </div>
  )
}

export function TimetableDialog({
  session: s,
  today,
  total,
  onCancel,
}: {
  session: Session
  today: number
  total: number
  onCancel: () => void
}) {
  const target = s.optional ? s.completed + s.minutes / 50 : 2
  return (
    <Panel width={1180} height={736} label="시간표" onCancel={onCancel}>
      <div className="flex gap-14 px-10 pt-7 text-[24px] font-bold">
        <section>
          <h3 className="mb-[10px]">오늘 시간표</h3>
          <Timetable session={s} minutes={s.preset} />
        </section>
        <section className="w-[530px]">
          <h3 className="mb-[17px]">오늘의 기록</h3>
          <dl className="h-[290px] space-y-[27px] rounded-[10px] border-2 px-7 py-6">
            {Object.entries({
              '오늘 목표': '2교시 (정규)',
              진행: s.completed + ' / ' + target + '교시',
              '오늘 공부 시간': studyTime(today),
            }).map(([name, value]) => (
              <div key={name}>
                <dt className="text-muted mb-1 text-[18px] font-medium">{name}</dt>
                <dd className="text-[26px]">{value}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-7 mb-[17px]">누적 총 공부 시간</h3>
          <div className="h-[120px] rounded-[10px] border-2 bg-[#f6ebd5] px-7 pt-[34px] text-[34px]">
            {studyTime(total)}
          </div>
        </section>
      </div>
      <Button primary className="absolute right-9 bottom-6 h-14 w-40 text-xl" onClick={onCancel}>
        닫기
      </Button>
    </Panel>
  )
}
