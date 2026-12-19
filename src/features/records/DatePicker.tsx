import { useEffect, useRef, useState } from 'react'
import { dateKey } from './records'

interface Props {
  value: string
  onChange: (date: string) => void
}

export function DatePicker({ value, onChange }: Props) {
  const today = dateKey()
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => new Date((value || today).slice(0, 7) + '-01T00:00:00'))
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const year = month.getFullYear()
  const index = month.getMonth()
  const days = new Date(year, index + 1, 0).getDate()
  function dismiss() {
    setOpen(false)
    trigger.current?.focus()
  }
  useEffect(() => {
    if (!open) return
    function closeOutside(e: Event) {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
    }
  }, [open])
  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          e.preventDefault()
          dismiss()
        }
      }}
    >
      <span id="date-label">D-day 날짜</span>
      <button
        ref={trigger}
        type="button"
        aria-labelledby="date-label date-value"
        aria-expanded={open}
        className="field mt-3 block h-[62px] w-full rounded-lg border-2 text-left enabled:hover:translate-none!"
        onClick={() => setOpen(!open)}
      >
        <span id="date-value" className={value ? '' : 'text-[#877966]'}>
          {value ? value.replaceAll('-', '.') : '날짜 선택 ▾'}
        </span>
      </button>
      {open && (
        <section
          aria-label="날짜 선택"
          className="bg-paper border-ink absolute top-full left-0 z-10 mt-2 h-[356px] w-[380px] rounded-xl border-2 px-5 shadow-[0_6px_0_#2e1f14bf]"
        >
          <header className="-mx-3 flex h-[58px] items-center justify-between">
            <button
              type="button"
              className="size-10 text-[26px] disabled:opacity-30"
              aria-label="이전 달"
              disabled={dateKey(month).slice(0, 7) <= today.slice(0, 7)}
              onClick={() => setMonth(new Date(year, index - 1, 1))}
            >
              ‹
            </button>
            <span aria-live="polite">
              {year}년 {index + 1}월
            </span>
            <button
              type="button"
              className="size-10 text-[26px]"
              aria-label="다음 달"
              onClick={() => setMonth(new Date(year, index + 1, 1))}
            >
              ›
            </button>
          </header>
          <div className="grid grid-cols-7 text-center text-[15px] text-[#877966]">
            {Array.from('일월화수목금토', (d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="mt-3 grid auto-rows-[42px] grid-cols-7 place-items-center text-[16px] font-medium">
            {Array.from({ length: days }, (_, i) => {
              const date = dateKey(new Date(year, index, i + 1))
              return (
                <button
                  key={date}
                  type="button"
                  aria-label={date}
                  aria-pressed={value === date}
                  aria-current={date === today ? 'date' : undefined}
                  disabled={date < today}
                  style={i === 0 ? { gridColumnStart: month.getDay() + 1 } : undefined}
                  className="enabled:hover:bg-mint aria-pressed:bg-pine! aria-pressed:text-paper size-9 rounded-full disabled:opacity-35"
                  onClick={() => {
                    onChange(date)
                    dismiss()
                  }}
                >
                  {i + 1}
                </button>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
