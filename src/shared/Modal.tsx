import { useLayoutEffect, useRef, type ReactNode } from 'react'

type ModalProps = {
  label: string
  children: ReactNode
  onCancel?: () => void
  tone?: 'night' | 'clear' | ''
}

export function Modal({ label, children, onCancel, tone = '' }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        onCancel?.()
      }}
      className={`stage text-ink place-items-center bg-transparent open:grid ${tone}`}
    >
      {children}
    </dialog>
  )
}

type PanelProps = ModalProps & {
  width: number
  height: number
  large?: boolean
  allowOverflow?: boolean
}
export function Panel({ width, height, large, allowOverflow, children, ...props }: PanelProps) {
  return (
    <Modal {...props}>
      <section
        className={`card relative ${allowOverflow ? '' : 'overflow-hidden'}`}
        style={{ width, height }}
      >
        <h2
          className={`border-pine bg-mint flex items-center rounded-t-[18px] border-b-[3px] font-bold ${large ? 'h-[71px] px-6 text-[34px]' : 'h-[53px] px-5 text-[21px]'}`}
        >
          {props.label}
        </h2>
        {children}
      </section>
    </Modal>
  )
}
