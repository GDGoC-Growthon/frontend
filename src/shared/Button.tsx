import type { ComponentProps } from 'react'

type Props = ComponentProps<'button'> & { primary?: boolean }
export function Button({ primary = false, type = 'button', className = '', ...props }: Props) {
  return (
    <button
      type={type}
      {...props}
      className={`border-ink rounded-[14px] border-[3px] font-bold shadow-[2px_4px_0_#2e1f14bf] disabled:bg-[#d7d7c8] disabled:text-[#8b8175] disabled:shadow-none ${primary ? 'bg-pine text-paper' : 'bg-paper text-ink'} ${className}`}
    />
  )
}

interface ActionsProps {
  wide?: boolean
  cancel?: string
  confirm: string
  disabled?: boolean
  onCancel: () => void
  onConfirm?: () => void
}
export function Actions({
  wide,
  cancel = '취소',
  confirm,
  disabled,
  onCancel,
  onConfirm,
}: ActionsProps) {
  return (
    <div
      className={`absolute inset-x-0 flex justify-center gap-10 text-[22px] ${wide ? 'bottom-9 [&>button]:min-w-[260px]' : 'bottom-7'}`}
    >
      <Button className="h-16 min-w-[230px] px-6" onClick={onCancel}>
        {cancel}
      </Button>
      <Button
        primary
        className="h-16 min-w-[230px] px-6"
        disabled={disabled}
        type={onConfirm ? 'button' : 'submit'}
        onClick={onConfirm}
      >
        {confirm}
      </Button>
    </div>
  )
}
