import { notificationsEnabled, requestAlerts } from '../session/notifications'
import { useRef, useState } from 'react'
import { Actions, Button } from '../../shared/Button'
import { Modal, Panel } from '../../shared/Modal'
import { NotificationTest } from './NotificationTest'
import { Timetable } from './Timetable'
import type { Minutes } from '../session/session'

export function NotificationGuide({
  overBoard,
  blocked,
  close,
  allow,
}: {
  overBoard?: boolean
  blocked: boolean
  close: () => void
  allow: () => void
}) {
  const [stillBlocked, setStillBlocked] = useState(false)
  function confirm() {
    if (blocked && !notificationsEnabled()) {
      setStillBlocked(true)
      return
    }
    allow()
  }
  return (
    <Panel
      tone={overBoard ? 'clear' : undefined}
      label={blocked ? '알림이 차단되어 있어요' : '알림 설정'}
      onCancel={close}
      width={blocked ? 1000 : 820}
      height={420}
    >
      <div className="text-center">
        {blocked ? (
          <>
            <h3 className="mt-[60px] text-[34px] font-bold">알림이 차단되어 있어요</h3>
            <p className="mt-7 flex items-center justify-center gap-3 text-[36px]">
              {'Notification' in window ? (
                <>
                  크롬 주소창 왼쪽 <img width="52" src="/art/site-settings.svg" alt="사이트 정보" />{' '}
                  아이콘 &gt; 알림 &gt; 허용으로 바꿔 주세요
                </>
              ) : (
                '이 브라우저에서는 알림을 지원하지 않아요.'
              )}
            </p>
            {stillBlocked && (
              <p role="alert" className="text-alert mt-2 text-[20px] font-bold">
                아직 알림이 꺼져 있어요. 사이트의 알림 권한을 확인해 주세요.
              </p>
            )}
          </>
        ) : (
          <>
            <img src="/art/bell.svg" className="mx-auto mt-10 size-10" alt="" />
            <h3 className="mt-6 text-[28px] font-bold">
              알림을 켜지 않으면
              <br />
              도전과제와 랭킹 참여가 제한돼요
            </h3>
            <p className="text-muted mt-7 text-[18px]">
              허용한 뒤 테스트 알림을 보내 볼 수 있어요.
            </p>
          </>
        )}
      </div>
      <Actions
        wide={blocked}
        cancel={blocked ? '다음에 할게요' : '괜찮아요'}
        confirm={blocked ? '켰어요' : '켤게요'}
        onCancel={close}
        disabled={blocked && !('Notification' in window)}
        onConfirm={confirm}
      />
    </Panel>
  )
}

export function Setup({ start }: { start: (minutes: Minutes) => void }) {
  const [choice, select] = useState<Minutes>()
  const [prompt, setPrompt] = useState<'ask' | 'blocked' | 'requesting' | 'test' | 'verify'>()
  const started = useRef(false)
  function begin() {
    if (!choice || started.current) return
    started.current = true
    start(choice)
  }
  async function allow() {
    setPrompt('requesting')
    const permission = await requestAlerts()
    if (started.current) return
    if (permission === 'denied') setPrompt('blocked')
    else if (permission === 'granted') setPrompt('verify')
    else begin()
  }
  if (prompt === 'test' || prompt === 'verify')
    return (
      <NotificationTest
        close={() => setPrompt(undefined)}
        start={prompt === 'verify' ? begin : undefined}
      />
    )
  if (prompt === 'requesting')
    return (
      <Modal label="알림 권한 요청 중" onCancel={begin}>
        <div className="card absolute bottom-14 flex items-center gap-10 px-9 py-5 text-[22px]">
          <p role="status">브라우저의 알림 허용을 기다리고 있어요.</p>
          <Button className="h-16 px-6" onClick={begin}>
            알림 없이 시작
          </Button>
        </div>
      </Modal>
    )
  if (prompt)
    return (
      <NotificationGuide blocked={prompt === 'blocked'} close={begin} allow={() => void allow()} />
    )
  return (
    <Panel width={960} height={640} label="시간표 설정">
      <div className="flex gap-10 px-9 pt-[23px]">
        <section className="flex w-[340px] flex-col">
          <h3 className="mt-1 mb-[19px] text-[22px] font-bold">프리셋</h3>
          {([50, 25] as const).map((m) => (
            <Button
              key={m}
              primary={choice === m}
              aria-pressed={choice === m}
              onClick={() => select(m)}
              className="mb-5 h-[120px] px-[25px] text-left shadow-none!"
            >
              <span className="text-[32px]">
                {m}분 / {m / 5}분
              </span>
              <span
                className={`mt-3 block text-[16px] font-normal ${choice === m ? 'text-paper' : 'text-[#64584d]'}`}
              >
                공부 {m}분 · 쉬는 시간 {m / 5}분 · {100 / m}번
              </span>
            </Button>
          ))}
          <Button
            className="flex h-14 items-center justify-center gap-3 text-[20px]"
            onClick={() => setPrompt('test')}
          >
            <img src="/art/bell.svg" className="size-6" alt="" />
            알림 설정 및 테스트
          </Button>
          <Button
            primary
            disabled={!choice}
            className="mt-auto h-[70px] text-[28px]"
            onClick={() => (notificationsEnabled() ? begin() : setPrompt('ask'))}
          >
            시작
          </Button>
        </section>
        <Timetable minutes={choice} />
      </div>
    </Panel>
  )
}
