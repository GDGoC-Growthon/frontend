import { Button } from '../../shared/Button'
import { canLeave, clock, duration, type Session } from '../session/session'

interface Props {
  session: Session
  computer: boolean
  changingMode: boolean
  toggle: () => void
  leave: () => void
  quit: () => void
}
export function Controls({ session: s, computer, changingMode, toggle, leave, quit }: Props) {
  const available = canLeave(s)
  const studying = s.phase === 'class'
  const interactive = studying || s.phase === 'break'
  return (
    <>
      <button
        className="absolute bottom-[22px] left-[52px] h-[106px] w-[104px]"
        disabled={!studying || !!s.interruption || changingMode}
        onClick={toggle}
        aria-label={computer ? '필기 모드로 전환' : '컴퓨터 공부 모드로 전환'}
      >
        <img className="size-full" src={computer ? '/art/laptop.svg' : '/art/pencil.svg'} alt="" />
      </button>
      {available ? (
        <Button
          className="absolute bottom-[34px] left-[1514px] h-[68px] w-[192px] text-[22px]"
          onClick={leave}
        >
          화장실
        </Button>
      ) : (
        <button
          disabled
          className="absolute bottom-[34px] left-[1514px] h-[68px] w-[192px] bg-[url(/art/locked.svg)] font-bold text-[#716e64]"
        >
          <span className="absolute top-[22px] left-[50px] text-[22px]">화장실</span>
          <span className="absolute top-[23px] right-2 text-[20px] tabular-nums">
            {studying ? clock(duration(s) - s.elapsed) : '00:00'}
          </span>
        </button>
      )}
      <button
        disabled={!interactive || !!s.interruption}
        className="absolute right-5 bottom-8 h-[72px] w-[182px] bg-[url(/art/quit.svg)] pb-1 text-[24px] font-bold text-[#312824]"
        onClick={quit}
      >
        그만하기
      </button>
    </>
  )
}
