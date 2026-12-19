import { challenges, type RecordBook } from '../records/records'
import { WalkingStudent } from './WalkingStudent'
import { frontWall, nearbyAction, type ClassroomDialog } from './movement'
import { useWalking } from './useWalking'

type Student = Pick<RecordBook, 'name' | 'title'>

function NameTag({ name, title }: Student) {
  return (
    <div className="absolute bottom-full left-[-65px] h-10 w-[130px] text-center font-bold">
      <img className="absolute inset-0" src="/art/nametag.svg" alt="" />
      <p className="relative mx-auto mt-[6px] w-[120px] truncate text-[16px]">{name}</p>
      {title !== undefined && (
        <div className="text-ink absolute bottom-[45px] left-[3px] grid h-8 w-[124px] place-items-center rounded-lg border-2 bg-[#ffcf72] py-1 text-[15px]">
          {challenges[title][1]}
        </div>
      )}
    </div>
  )
}

const prompts = {
  seat: { label: '자리에 앉기', left: 747, top: 755 },
  timetable: { label: '시간표 열기', left: 284, top: 180 },
  goal: { label: '목표 설정', left: 1110, top: 74 },
  board: { label: '게시판 열기', left: 1395, top: 180 },
}

interface Props {
  book: Student
  enabled: boolean
  open: (dialog: ClassroomDialog) => void
}

export function Students({ book, enabled, open }: Props) {
  const { player, walking } = useWalking(enabled, open)
  const action = player && nearbyAction(player)
  const prompt = action && prompts[action]
  const scale = player ? 0.64 + (player.y - frontWall) * 0.0009 : 1
  const tagX = player?.x ?? 867
  const tagY = player ? player.y - 385 * scale : 666
  const overTimer = tagX > 695 && tagX < 1225 && tagY < 460
  return (
    <div className="pointer-events-none absolute inset-0 isolate">
      {player && (
        <div
          role="img"
          aria-label={book.name + ' 캐릭터'}
          className="absolute"
          style={{
            transform: `translate3d(${player.x}px,${player.y}px,0) scale(${scale})`,
            zIndex: player.seatMotion ? 1 : 0,
          }}
        >
          <WalkingStudent
            player={
              action && !walking
                ? { ...player, facing: action === 'seat' ? 'right' : 'up' }
                : player
            }
            walking={walking}
          />
        </div>
      )}
      <img className="absolute inset-0" src="/art/desks.svg" alt="" />
      {!player && <img className="absolute inset-0" src="/art/seated.svg" alt="" />}
      <img className="absolute inset-0 z-10" src="/art/chair.svg" alt="" />
      {!overTimer && (
        <div className="absolute z-10" style={{ transform: `translate3d(${tagX}px,${tagY}px,0)` }}>
          <NameTag {...book} />
        </div>
      )}
      {enabled && !player && (
        <div className="bg-pine text-paper border-ink absolute bottom-10 left-[714px] z-10 flex h-[66px] w-[492px] items-center justify-center gap-3 rounded-full border-[3px] text-[22px] font-bold shadow-[0_4px_0_#352924]">
          <span className="flex gap-1">
            {['W', 'A', 'S', 'D'].map((key) => (
              <kbd
                className="bg-paper text-ink grid size-9 place-items-center rounded-lg font-sans"
                key={key}
              >
                {key}
              </kbd>
            ))}
          </span>
          이동 <span className="mx-2 h-6 border-l-2 border-white/50" />
          <kbd className="text-ink grid size-9 place-items-center rounded-lg bg-[#ffd36b] font-sans">
            E
          </kbd>
          상호작용
        </div>
      )}
      {enabled && prompt && (
        <p
          role="status"
          style={{ left: prompt.left, top: prompt.top }}
          className="border-ink text-ink absolute flex h-[68px] w-[240px] items-center justify-center gap-3 rounded-2xl border-[3px] bg-[#ffd36b] text-[24px] font-bold shadow-[0_4px_0_#352924]"
        >
          <kbd className="bg-pine text-paper grid size-10 place-items-center rounded-lg font-sans">
            E
          </kbd>
          {prompt.label}
        </p>
      )}
    </div>
  )
}
