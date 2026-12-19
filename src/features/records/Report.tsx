import { Button } from '../../shared/Button'
import { Modal } from '../../shared/Modal'
import { studyTime } from '../session/session'
import { challenges, type Day } from './records'
import './records.css'

export function Award({ id }: { id: number }) {
  return (
    <div
      className="award relative h-[150px] w-[102px] shrink-0 overflow-hidden text-center"
      style={{
        filter: [0, 2].includes(id)
          ? 'sepia(.5) saturate(1.8)'
          : [3, 4].includes(id)
            ? 'grayscale(1)'
            : 'none',
      }}
    >
      <img src="/art/award.svg" className="size-full" alt="" />
      <strong className="absolute inset-x-0 top-6 text-xs tracking-[3px]">
        {challenges[id][0]}
      </strong>
    </div>
  )
}

interface Props {
  early: boolean
  day: Day
  name: string
  date: string
  exit: () => void
}
export function Report({ early, day, name, date, exit }: Props) {
  const heading = early ? '조퇴증' : '오늘 하루 기록'
  return (
    <Modal label={heading}>
      <section
        className={`card report relative pt-[54px] ${early ? 'h-[860px] w-[700px] px-[76px]' : 'h-[899px] w-[1160px] px-24'}`}
      >
        <h2 className="text-center text-[44px] font-bold">{heading}</h2>
        <p className="text-muted mt-3 text-center text-[22px]">뽀모고등학교</p>
        <dl className={early ? 'border-line mt-9 border-t-2 pt-5' : 'mt-4'}>
          {Object.entries({
            이름: name,
            날짜: date.replaceAll('-', '.'),
            '오늘 공부 시간': studyTime(day.seconds),
            '완료한 교시': day.periods + '교시',
          }).map(([label, value]) => (
            <div
              key={label}
              className={`border-line flex items-center border-b ${early ? 'h-[90px]' : 'h-[70px]'}`}
            >
              <dt className="text-muted w-[45%] max-w-[280px] text-[22px]">{label}</dt>
              <dd className="truncate text-[26px] font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        {!early && (
          <>
            <h3 className="mt-8 mb-4 text-[22px] font-bold">오늘 받은 상장</h3>
            <div className="text-muted flex h-[230px] items-center justify-center gap-8 rounded-xl border-2 border-dashed border-[#a4ab9d] text-[22px]">
              {day.awards.length
                ? day.awards.map((id) => <Award key={id} id={id} />)
                : '받은 상장이 없어요'}
            </div>
          </>
        )}
        <Button
          primary
          onClick={exit}
          className={`absolute left-1/2 h-[70px] -translate-x-1/2 text-[26px] ${early ? 'bottom-9 w-[300px]' : 'bottom-14 w-[556px]'}`}
        >
          {early ? '닫기' : '하교'}
        </Button>
      </section>
    </Modal>
  )
}
