import { useState } from 'react'
import { Admission } from '../features/admission/Admission'
import type { Client } from '../api/client'
import type { Student } from '../features/admission/accounts'
import { Stage } from '../shared/Stage'
import { School } from './School'

export function App() {
  const [entry, setStudent] = useState<{ student: Student; client?: Client }>()
  return (
    <Stage>
      {entry ? (
        <School {...entry} exit={() => setStudent(undefined)} />
      ) : (
        <Admission onEnter={setStudent} />
      )}
    </Stage>
  )
}
