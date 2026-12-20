import { useEffect, useState } from 'react'
import type { Session } from '../session/session'
import { dateKey, save, updateBook, type RecordBook } from './records'

type Preferences = Pick<RecordBook, 'pinned' | 'title' | 'goal'>

// Keep a checkpoint of credited totals. A preference change, pause or re-render
// must never credit the same study time twice.
export function useRecordBook(initial: RecordBook, session: Session, alerts: boolean) {
  const online = initial.userId !== undefined
  const { studied, completed, cleanStreak } = session
  const date = dateKey()
  const [snapshot, setSnapshot] = useState(() => ({
    date,
    studied,
    completed,
    book: online ? initial : updateBook(initial, session, date, alerts),
  }))
  const { book } = snapshot
  if (
    !online &&
    (date !== snapshot.date ||
      studied !== snapshot.studied ||
      completed !== snapshot.completed ||
      book.streak !== cleanStreak ||
      book.participates !== alerts)
  ) {
    const delta = {
      studied: studied - snapshot.studied,
      completed: completed - snapshot.completed,
      cleanStreak,
    }
    setSnapshot({ date, studied, completed, book: updateBook(book, delta, date, alerts) })
  }
  useEffect(() => {
    if (!online) save(book)
  }, [book, online])
  function change(patch: Preferences) {
    setSnapshot((previous) => ({ ...previous, book: { ...previous.book, ...patch } }))
  }
  return { book, date: snapshot.date, change }
}
