import { Actions, Button } from '../../shared/Button'
import { Modal, Panel } from '../../shared/Modal'
import { alarmNumber, type Session, type sessionReducer } from './session'
import './choices.css'
import type { Dispatch } from 'react'

type Props = {
  session: Session
  dispatch: Dispatch<Parameters<typeof sessionReducer>[1]>
  name: string
}

function callStudent(name: string) {
  const last = name.at(-1)
  if (!last || !/[가-힣]/.test(last)) return name + '!'
  const hasFinal = (last.charCodeAt(0) - 0xac00) % 28 !== 0
  return name + (hasFinal ? '아!' : '야!')
}

const choices = [
  ['meal', '밥 먹으러 가기', '시간 제한 없이 쉬어요', '원할 때 [복귀]를 눌러요', '#ffe8b9'],
  ['sleep', '엎드려 자기', '20분 낮잠', '알람으로 깨워 줘요', '#d4e6e9'],
  ['study', '바로 자율 선택', '점심 없이', '바로 다음 공부를 골라요', '#d4e8d8'],
] as const

export function Choices({ session: s, dispatch, name }: Props) {
  const wake = () => dispatch({ type: 'go', phase: 'extra' })
  const close = () => dispatch({ type: 'go', phase: 'closing' })
  switch (s.phase) {
    case 'lunch':
      return (
        <Panel label="점심시간" large width={1040} height={560}>
          <h3 className="mt-[27px] mb-[34px] text-center text-[28px] font-bold">
            정규 교시를 다 마쳐서 열렸어요
          </h3>
          <div className="flex justify-center gap-[30px]">
            {choices.map(([icon, title, line1, line2, background], i) => (
              <button
                key={icon}
                style={{ background }}
                className="choice border-ink flex h-[350px] w-[300px] flex-col items-center rounded-[14px] border-[3px] pt-[59px] text-[20px] shadow-[2px_6px_0_#2e1f14bf]"
                onClick={() =>
                  dispatch({ type: 'go', phase: i === 0 ? 'meal' : i === 1 ? 'nap' : 'extra' })
                }
              >
                <img width="128" className="h-[98px]" src={`/art/${icon}.svg`} alt="" />
                <strong className="mt-3 mb-6 text-[30px]">{title}</strong>
                <span className="text-[#64584d]">
                  {line1}
                  <br />
                  {line2}
                </span>
              </button>
            ))}
          </div>
        </Panel>
      )
    case 'nap': {
      const alarm = alarmNumber(s)
      return (
        <Modal label="낮잠" tone="night">
          {alarm ? (
            <>
              <img
                className="absolute inset-0"
                src={alarm === 1 ? '/art/chime.svg' : '/art/chime-' + alarm + '.svg'}
                alt=""
              />
              <section
                role="alert"
                className="card relative mb-[60px] h-[300px] w-[640px] pt-14 text-center"
              >
                <h2 className="truncate px-4 text-[32px] font-bold">
                  {['일어나~', callStudent(name), '마지막이다!'][alarm - 1]}
                </h2>
                <p className="text-muted mt-5 text-[18px]">알람 {alarm} / 3</p>
                <Button className="mt-[58px] h-16 w-[230px] text-[22px]" onClick={wake}>
                  일어났어요
                </Button>
              </section>
            </>
          ) : (
            <ReturnButton onClick={wake} />
          )}
        </Modal>
      )
    }
    case 'meal':
      return <ReturnButton onClick={wake} />
    case 'overslept':
      return (
        <Panel label="하교 처리" large width={760} height={360}>
          <div className="mt-14 text-center">
            <h3 className="text-[32px] font-bold">안 일어나서 하교 처리되었어요..</h3>
            <p className="text-muted mt-4 text-[22px]">지금까지 기록은 저장했어요</p>
            <Button onClick={close} className="mt-[50px] h-16 w-[230px] text-[22px]">
              확인
            </Button>
          </div>
        </Panel>
      )
    case 'extra':
      return (
        <Panel label="자율 선택" large width={1040} height={560}>
          <h3 className="my-[33px] text-center text-[36px] font-bold">한 교시 더 할래?</h3>
          <div className="mx-9 grid grid-cols-2 gap-5">
            {([50, 25] as const).map((m) => (
              <button
                key={m}
                onClick={() => dispatch({ type: 'extend', minutes: m })}
                className={`choice grid h-[186px] place-items-center rounded-[20px] border-[3px] py-1 text-xl shadow-[2px_5px_0_#2e1f14bf] ${m === 50 ? 'bg-[#d9eddb]' : 'bg-[#fde8c0]'}`}
              >
                <strong className="text-[30px]">{m === 50 ? '한 교시 더' : '짧게 한 교시'}</strong>
                {m}분 ({m / 50}교시)
                <img src={m === 50 ? '/art/long.svg' : '/art/short.svg'} width="52" alt="" />
              </button>
            ))}
            <Button
              onClick={close}
              className="choice col-span-2 h-[130px] rounded-[20px] text-[30px]"
            >
              하교하기
              <span className="text-muted mt-5 block text-[20px] font-normal">
                오늘은 여기까지, 종례로 가요
              </span>
            </Button>
          </div>
        </Panel>
      )
    default:
      return null
  }
}

function ReturnButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      className="return-button absolute bottom-[70px] left-[800px] h-20 w-[320px] text-[30px]"
      onClick={onClick}
    >
      복귀
    </Button>
  )
}

export function Quit({
  optional,
  cancel,
  confirm,
}: {
  optional: boolean
  cancel: () => void
  confirm: () => void
}) {
  return (
    <Panel label="그만하기" width={760} height={360} onCancel={cancel}>
      <h3 className="mt-[70px] text-center text-[32px] font-bold">
        {optional ? '하교할까요?' : '조퇴할까요?'}
      </h3>
      <p className="text-muted mt-4 text-center text-lg">
        {optional
          ? '오늘 목표는 이미 채웠어요! 이번 교시는 인정되지 않고 공부한 시간만 기록돼요.'
          : '이번 교시는 인정되지 않고, 공부한 시간만 기록돼요.'}
      </p>
      <Actions confirm="그만하기" onCancel={cancel} onConfirm={confirm} />
    </Panel>
  )
}
