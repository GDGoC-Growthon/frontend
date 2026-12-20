import { useState } from 'react'
import { DatePicker } from './DatePicker'
import { Actions } from '../../shared/Button'
import { Panel } from '../../shared/Modal'
import { dateKey, goalLabel, type Goal } from './records'

export function GoalForm({
  goal,
  cancel,
  save,
}: {
  goal?: Goal
  cancel: () => void
  save: (next: Goal) => void
}) {
  const [text, setText] = useState(goal?.text ?? '')
  const [date, setDate] = useState(goal?.date ?? '')
  // The server uses @Size on the trimmed Java String (UTF-16 code units).
  const length = text.trim().length
  const valid = !!text.trim() && length <= 10 && date >= dateKey()
  return (
    <Panel allowOverflow label="칠판 — 나의 목표" width={820} height={620} onCancel={cancel}>
      <form
        className="px-[46px] pt-[36px] text-[20px] font-bold"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) save({ text: text.trim(), date })
        }}
      >
        <label className="relative block h-[148px]">
          나의 목표 (10자 이내)
          <input
            className="field aria-invalid:border-alert mt-3 block h-[62px] w-full pr-28"
            aria-invalid={length > 10}
            placeholder="예) 수능"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <span className="absolute top-[54px] right-8 text-[18px] font-medium text-[#877966]">
            {length} / 10
          </span>
          {length > 10 && (
            <span className="text-alert text-lg">
              10자 이내로 써 주세요
              {Array.from(text.trim()).length !== length && ' · 일부 이모지는 2자로 계산돼요'}
            </span>
          )}
        </label>
        <DatePicker value={date} onChange={setDate} />
        <p className="text-muted mt-8 text-[17px] font-medium">칠판에 이렇게 보여요</p>
        <div className="border-ink text-paper mt-2 flex h-[84px] items-center justify-end rounded-md border-[6px] bg-[#567566] px-5 text-[26px] font-medium">
          {valid
            ? goalLabel({ text: text.trim(), date })
            : (text.trim() && length <= 10 ? text.trim() : '목표') + ' D-n'}
        </div>
        <Actions onCancel={cancel} confirm="저장" disabled={!valid} />
      </form>
    </Panel>
  )
}
