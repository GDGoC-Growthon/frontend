import { useState } from 'react'
import { Admission } from '../features/admission/Admission'
import type { Student } from '../features/admission/accounts'
import { Stage } from '../shared/Stage'

export function App() {
  const [student, setStudent] = useState<Student>()
  return <Stage>{student ? <p>{student.name}</p> : <Admission onEnter={setStudent} />}</Stage>
}
