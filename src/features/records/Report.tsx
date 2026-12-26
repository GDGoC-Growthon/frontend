import { useState } from 'react'
import { DashedBorder } from '../../shared/DashedBorder'
import { Button } from '../../shared/Button'
import { Modal } from '../../shared/Modal'
import { studyTime } from '../session/session'
import { awardCodes, challenges, type Day } from './records'
import './records.css'

function diligence(hours: number) {
  return `위 학생은 총 ${hours}시간 동안 공부하며\n꾸준한 노력을 보여 주었기에`
}

const citations: Record<(typeof awardCodes)[number], string> = {
  EFFORT: '위 학생은 첫 교시를 끝까지 마치며\n배움의 첫걸음을 내디뎠기에',
  PERFECT_ATTENDANCE: '위 학생은 20일 연속\n정규 교시를 성실히 마쳤기에',
  EXEMPLARY: '위 학생은 열 교시 연속으로\n학습 규칙을 지켜 모범이 되었기에',
  DILIGENCE_10H: diligence(10),
  DILIGENCE_30H: diligence(30),
  DILIGENCE_50H: diligence(50),
  IMPROVEMENT: '위 학생은 지난주보다 더 오래\n공부하며 성장하였기에',
  ACADEMIC_EXCELLENCE: '위 학생은 이달 누적 공부 시간\n1위를 차지하였기에',
}

export function Award({ id, earned = true }: { id: number; earned?: boolean }) {
  return (
    <div
      className="award relative h-[150px] w-[102px] shrink-0 overflow-hidden text-center"
      data-earned={earned}
    >
      <img
        src={earned ? '/art/award-earned.svg' : '/art/award-locked.svg'}
        className="size-full"
        alt=""
      />
      <strong>{challenges[id][0]}</strong>
      <span>
        {citations[awardCodes[id]]}
        <br />이 상장을 수여합니다.
      </span>
    </div>
  )
}

function DailyAwards({ awards }: { awards: number[] }) {
  const [position, select] = useState(0)
  const id = awards[position]
  return (
    <div className="relative flex h-[230px] items-center justify-center rounded-2xl text-[22px]">
      <DashedBorder radius={16} width={3} dash="12 10" />
      {id === undefined ? (
        <p className="text-[#877966]">받은 상장이 없어요</p>
      ) : (
        <>
          <div aria-live="polite" className="flex w-full items-center gap-10 px-10">
            <div className="daily-award relative" key={id}>
              <Award id={id} />
              <span className="award-stars" aria-hidden="true">
                <span>✦</span>
                <span>✦</span>
                <span>✦</span>
                <span>✦</span>
                <span>✦</span>
              </span>
            </div>
            <div className="pb-4">
              <h4 className="text-[30px] font-bold">{challenges[id][1]}</h4>
              <p className="text-muted mt-[14px] text-[20px]">
                {challenges[id][0]} · {challenges[id][2]}
              </p>
            </div>
          </div>
          {awards.length > 1 && (
            <nav className="absolute right-5 bottom-3 flex items-center gap-3 text-[18px]">
              <button
                type="button"
                aria-label="이전 상장"
                className="size-10 text-[28px]"
                onClick={() => select((position + awards.length - 1) % awards.length)}
              >
                ‹
              </button>
              {position + 1} / {awards.length}
              <button
                type="button"
                aria-label="다음 상장"
                className="size-10 text-[28px]"
                onClick={() => select((position + 1) % awards.length)}
              >
                ›
              </button>
            </nav>
          )}
        </>
      )}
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
        className={`card report relative ${early ? 'h-[860px] w-[700px] px-[76px] pt-[46px]' : 'h-[899px] w-[1160px] px-24 pt-14'}`}
      >
        <h2
          className={
            early ? 'text-center text-[48px] font-bold' : 'text-center text-[44px] font-bold'
          }
        >
          {heading}
        </h2>
        <p
          className={`text-muted text-center ${early ? 'mt-3 text-[20px]' : 'mt-[11px] text-[22px]'}`}
        >
          뽀모고등학교
        </p>
        <dl className={early ? '-mx-5 mt-[26px] border-t-2 border-[#a4ab9d] px-5' : 'mt-[15px]'}>
          {Object.entries({
            이름: name,
            날짜: date.replaceAll('-', '.'),
            '오늘 공부 시간': studyTime(day.seconds),
            '완료한 교시': day.periods + '교시',
          }).map(([label, value]) => (
            <div
              key={label}
              className={`border-line flex items-center border-b ${early ? 'h-[89px] pt-3' : 'h-[70px] pt-2'}`}
            >
              <dt className={early ? 'text-muted w-[240px] text-[20px]' : 'w-[280px] text-[22px]'}>
                {label}
              </dt>
              <dd className="truncate text-[26px] font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        {!early && (
          <>
            <h3 className="mt-[34px] mb-[14px] text-[22px] font-bold">오늘 받은 상장</h3>
            <DailyAwards awards={day.awards} />
          </>
        )}
        <Button
          primary
          onClick={exit}
          className={`absolute inset-x-0 mx-auto h-[70px] ${early ? 'bottom-9 w-[300px] text-[24px]' : 'bottom-14 h-[72px] w-[556px] text-[28px]'}`}
        >
          {early ? '닫기' : '하교'}
        </Button>
      </section>
    </Modal>
  )
}
