import { DashedBorder } from '../../shared/DashedBorder'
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
  const [studySize, restSize] = compact
    ? short
      ? [11, 9.5]
      : [16, 13.4]
    : short
      ? [18, 15]
      : [24, 19]
  const rowHeight = compact ? (short ? 18.25 : 36) : short ? 38 : 66
  return (
    <div
      className={
        compact
          ? 'border-ink h-[256px] w-[248px] rounded-[3px] border-[3px] bg-[#fffaf0] px-2 text-[#312824] shadow-[3px_3px_0_#654b37]'
          : 'border-ink bg-paper h-[500px] w-[500px] rounded border-[6px] px-[18px]'
      }
    >
      <div
        className={`relative grid place-items-center border-b-2 font-bold ${compact ? 'h-[34px] border-[#312824] text-[22px]' : 'border-line h-[60px] text-[28px]'}`}
      >
        {compact && (
          <>
            <i className="border-ink absolute top-0.5 -left-1.5 size-2.5 rounded-full border bg-[#75abc7]" />
            <i className="border-ink absolute top-0.5 -right-1.5 size-2.5 rounded-full border bg-[#ed7960]" />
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
                    fontSize: rest ? restSize : studySize,
                  }}
                  className={`border-line relative flex items-center justify-between border-b ${compact ? 'pr-3 pl-[21px]' : 'px-4'} ${compact && !rest ? 'font-bold' : 'font-medium'} ${highlight}`}
                >
                  {compact && i === active && !past && (
                    <i className="absolute left-[7px] size-2 rounded-full border bg-[#f4a9a8]" />
                  )}
                  <span className={compact && rest ? 'text-[#406553]' : ''}>
                    {rest ? '쉬는 시간' : ((i / 2 + 1) * minutes) / 50 + '교시'}
                  </span>
                  <span
                    className={
                      compact
                        ? short
                          ? rest
                            ? 'text-[10px]'
                            : 'text-[10.5px]'
                          : 'text-[14.6px]'
                        : rest
                          ? 'font-normal'
                          : ''
                    }
                  >
                    {rest ? minutes / 5 + '분' : '공부 ' + minutes + '분'}
                  </span>
                </div>
              )
            })}
          </div>
          <div
            style={{ height: compact ? 52 : short ? 84 : 124 }}
            className={`relative grid place-items-center rounded font-bold ${compact ? 'mt-1.5 text-[16px]' : 'mt-[14px] text-[24px]'} ${session?.optional ? 'bg-pine text-paper' : compact ? 'text-[#406553]' : ''}`}
          >
            {!session?.optional && <DashedBorder radius={6} dash={compact ? '6 4' : '10 8'} />} 자율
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
