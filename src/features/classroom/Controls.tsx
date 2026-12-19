import { Button } from '../../shared/Button'
import { canLeave, clock, duration, type Session } from '../session/session'

interface Props {
  session: Session
  computer: boolean
  toggle: () => void
  leave: () => void
  quit: () => void
}
export function Controls({ session: s, computer, toggle, leave, quit }: Props) {
  const available = canLeave(s)
  const rest = s.phase === 'break'
  return (
    <>
      <button
        className="absolute bottom-[22px] left-[52px] size-[104px] disabled:grayscale"
        disabled={rest}
        onClick={toggle}
        aria-label={computer ? '필기 모드로 전환' : '컴퓨터 공부 모드로 전환'}
      >
        <img className="size-full" src={computer ? '/art/laptop.svg' : '/art/pencil.svg'} alt="" />
      </button>
      <Button
        disabled={!available}
        className="absolute bottom-[34px] left-[1514px] flex h-[68px] w-[192px] items-center justify-center gap-3 text-[22px] disabled:bg-[#e8e5db] disabled:text-[#716e64]"
        onClick={leave}
      >
        {!available && !rest && <img src="/art/lock.svg" width="20" alt="잠금" />}화장실
        {!available && !rest && (
          <span className="text-xl tabular-nums">{clock(duration(s) - s.elapsed)}</span>
        )}
      </Button>
      <Button className="absolute right-5 bottom-9 h-[68px] w-[182px] text-[24px]" onClick={quit}>
        그만하기
      </Button>
    </>
  )
}
