import { useState, useSyncExternalStore, useEffect, type ReactNode } from 'react'
import { ApiError, type Client } from '../api/client'
import { SchoolServer } from '../api/school'
import { Panel } from '../shared/Modal'
import { Button } from '../shared/Button'

interface Props {
  client: Client
  children: (server: SchoolServer) => ReactNode
  exit: () => void
}

export function OnlineSchool({ client, children, exit }: Props) {
  const [server] = useState(() => new SchoolServer(client))
  const { loaded, failure } = useSyncExternalStore(server.subscribe, server.snapshot)
  useEffect(() => server.load(), [server])
  const expired = failure instanceof ApiError && failure.status === 401
  return (
    <>
      {loaded ? (
        children(server)
      ) : (
        <p role="status" className="grid h-full place-items-center text-3xl font-bold">
          오늘의 기록을 불러오고 있어요
        </p>
      )}
      {failure && (
        <Panel label="연결 확인" width={820} height={360}>
          <p role="alert" className="mt-16 px-12 text-center text-[24px] font-bold">
            {expired ? '로그인이 만료됐어요. 다시 등교해 주세요.' : failure.message}
          </p>
          <div className="absolute inset-x-0 bottom-10 flex justify-center gap-8">
            <Button onClick={exit} className="h-16 w-52 text-xl">
              교문으로
            </Button>
            {!expired && (
              <Button primary onClick={server.retry} className="h-16 w-52 text-xl">
                다시 시도
              </Button>
            )}
          </div>
        </Panel>
      )}
    </>
  )
}
