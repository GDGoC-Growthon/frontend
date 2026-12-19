import { useState } from 'react'
import { Admission } from '../features/admission/Admission'
import type { Student } from '../features/admission/accounts'
import { Stage } from '../shared/Stage'
import { School } from './School'

export function App() {
  const [student, setStudent] = useState<Student>()
  return (
    <Stage>
      {student ? (
        <School student={student} exit={() => setStudent(undefined)} />
      ) : (
        <Admission onEnter={setStudent} />
      )}
    </Stage>
  )
}
