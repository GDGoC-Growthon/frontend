import { useEffect, useRef, useState } from 'react'
import { Button } from '../../shared/Button'
import { Panel } from '../../shared/Modal'
import { notificationsEnabled, requestAlerts, showNotice } from '../session/notifications'

type Step = 'idle' | 'asking' | 'sent' | 'help' | 'failed' | 'blocked' | 'dismissed'
type Props = {
  close: () => void
  start?: () => void
  overBoard?: boolean
  onEnabled?: () => void
}

function settingsHint() {
  const ua = navigator.userAgent
  if (/Android|iPhone|iPad/i.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1))
    return '기기 설정에서 브라우저 알림을 확인해 주세요. 모바일에서는 배너가 지원되지 않을 수 있어요.'
  if (/Mac/.test(ua))
    return 'Mac 시스템 설정 → 알림 → 브라우저에서 알림과 데스크탑 배너를 켜 주세요.'
  if (/Windows/.test(ua))
    return 'Windows 설정 → 시스템 → 알림 → 브라우저에서 알림 배너 표시를 켜 주세요.'
  return '시스템 설정에서 사용 중인 브라우저의 알림과 배너 표시를 켜 주세요.'
}

export function NotificationTest({ close, start, overBoard, onEnabled }: Props) {
  const [step, setStep] = useState<Step>('idle')
  const closeNotice = useRef<(() => void) | undefined>(undefined)
  const request = useRef(0)
  const unsupported = !('Notification' in window)
  const help = step === 'help' || step === 'failed'
  const pending = step === 'asking'

  function reset() {
    request.current++
    closeNotice.current?.()
    closeNotice.current = undefined
  }
  useEffect(() => reset, [])

  async function send() {
    reset()
    const id = request.current
    if (!notificationsEnabled()) {
      setStep('asking')
      const permission = await requestAlerts()
      if (id !== request.current) return
      if (permission !== 'granted' || !notificationsEnabled()) {
        setStep(permission === 'default' ? 'dismissed' : 'blocked')
        return
      }
      onEnabled?.()
    }

    // A browser show event cannot confirm that the OS displayed a banner.
    setStep('sent')
    closeNotice.current = showNotice(
      'test',
      '테스트 알림이에요. 교실로 돌아와 배너가 보였는지 알려 주세요.',
      {
        onError: () => setStep('failed'),
      },
    )
  }

  return (
    <Panel
      label="알림 설정"
      onCancel={close}
      tone={overBoard ? 'clear' : undefined}
      width={860}
      height={508}
    >
      <div className="flex h-[338px] flex-col items-center justify-center gap-5 px-14 text-center">
        <img src="/art/bell.svg" className="size-14" alt="" />
        {unsupported ? (
          <>
            <h3 className="text-[30px] font-bold">이 브라우저는 알림을 지원하지 않아요</h3>
            <p className="text-muted text-xl">컴퓨터의 일반 브라우저 창에서 다시 시도해 주세요.</p>
          </>
        ) : help || step === 'blocked' ? (
          <>
            <h3 role={step === 'help' ? undefined : 'alert'} className="text-[30px] font-bold">
              {step === 'blocked'
                ? '사이트 알림을 허용해 주세요'
                : step === 'failed'
                  ? '테스트 알림을 보내지 못했어요'
                  : '배너가 보이지 않나요?'}
            </h3>
            <div className="text-muted space-y-2 text-[20px] leading-relaxed break-keep">
              <p>주소창 왼쪽 사이트 설정에서 알림을 허용해 주세요.</p>
              <p className="text-balance">{settingsHint()}</p>
              <p>집중 모드나 방해 금지 모드가 켜져 있는지도 확인해 주세요.</p>
            </div>
          </>
        ) : step === 'sent' ? (
          <>
            <h3 role="status" className="text-[30px] font-bold">
              화면에 알림 배너가 보였나요?
            </h3>
            <p className="text-muted text-xl">뽀모고등학교에서 보낸 테스트 알림을 확인해 주세요.</p>
            <div className="mt-3 flex gap-6">
              <Button
                className="h-16 w-[236px] text-[22px]"
                onClick={() => {
                  reset()
                  setStep('help')
                }}
              >
                안 왔어요
              </Button>
              <Button primary className="h-16 w-[236px] text-[22px]" onClick={start ?? close}>
                {start ? '잘 왔어요 · 시작' : '잘 왔어요'}
              </Button>
            </div>
          </>
        ) : (
          <>
            <h3 className="text-[30px] font-bold">알림이 잘 오는지 확인해 보세요</h3>
            <p role="status" className="text-muted text-xl">
              {pending
                ? '브라우저에서 알림을 허용해 주세요.'
                : step === 'dismissed'
                  ? '알림 권한을 허용해야 테스트를 보낼 수 있어요.'
                  : '다른 화면에서 공부할 때도 선생님의 호명을 받을 수 있어요.'}
            </p>
          </>
        )}
      </div>
      <div className="border-line mx-10 flex items-center justify-center gap-6 border-t-2 pt-5">
        <Button className="h-16 min-w-[236px] px-6 text-[22px]" onClick={start ?? close}>
          {start ? '건너뛰고 시작' : overBoard ? '게시판으로 돌아가기' : '시간표로 돌아가기'}
        </Button>
        {!unsupported && step !== 'sent' && (
          <Button
            primary
            disabled={pending}
            className="h-16 min-w-[236px] px-6 text-[22px]"
            onClick={() => void send()}
          >
            {pending
              ? '권한 응답 대기 중'
              : help || step === 'blocked'
                ? '다시 보내기'
                : '테스트 알림 보내기'}
          </Button>
        )}
      </div>
    </Panel>
  )
}
