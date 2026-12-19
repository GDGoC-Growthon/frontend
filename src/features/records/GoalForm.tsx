import { useState } from 'react'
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
  const length = Array.from(text).length
  const valid = !!text.trim() && length <= 10 && date >= dateKey()
  return (
    <Panel label="칠판 — 나의 목표" width={820} height={620} onCancel={cancel}>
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
          <span className="text-muted absolute top-[54px] right-8 text-lg">{length} / 10</span>
          {length > 10 && <span className="text-alert text-lg">10자 이내로 입력해 주세요.</span>}
        </label>
        <label>
          D-day 날짜
          <input
            type="date"
            min={dateKey()}
            className="field mt-3 block h-[62px] w-full"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <p className="text-muted mt-8 text-[17px] font-medium">칠판에 이렇게 보여요</p>
        <div className="border-ink text-paper mt-2 flex h-[84px] items-center justify-end rounded-md border-[6px] bg-[#567566] px-5 text-[26px]">
          {valid ? goalLabel({ text, date }) : '목표 D-n'}
        </div>
        <Actions onCancel={cancel} confirm="저장" disabled={!valid} />
      </form>
    </Panel>
  )
}
