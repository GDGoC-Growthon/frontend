import { challenges, type RecordBook } from '../records/records'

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

export function Students({ book }: { book: Student }) {
  return (
    <div className="pointer-events-none absolute inset-0">
      <img className="absolute inset-0" src="/art/desks.svg" alt="" />
      <img className="absolute inset-0" src="/art/seated.svg" alt="" />
      <img className="absolute inset-0" src="/art/chair.svg" alt="" />
      <div className="absolute top-[666px] left-[867px]">
        <NameTag {...book} />
      </div>
    </div>
  )
}
