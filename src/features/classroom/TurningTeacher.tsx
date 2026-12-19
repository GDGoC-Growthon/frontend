// Signed quarter-turn. The eyes lead, followed by shoulders and feet.
export function TurningTeacher({ turn }: { turn: number }) {
  const t = Math.abs(turn)
  const head = turn * (2 - t)
  const pivot = t * t * (3 - 2 * t)
  const legs = 1 - 0.42 * t * t
  const torso = 1 - 0.32 * pivot
  const gaze = 1 - 0.29 * Math.abs(head)
  const dip = Math.sin(Math.PI * t) * 2
  const direction = Math.sign(turn)
  const release = Math.max(0, (t - 0.45) / 0.55)
  const clipNearSide = (amount: number) => {
    if (!release) return undefined
    return direction > 0 ? `inset(0 ${amount}% 0 0) fill-box` : `inset(0 0 0 ${amount}%) fill-box`
  }
  const shift = -15 * head + 53 * (1 - gaze)
  return (
    <svg
      className="absolute bottom-[-14px] left-[-85px] h-[350px] w-[170px]"
      viewBox="-25 -10 170 350"
    >
      <g transform={`translate(60 0) scale(${torso} 1) translate(-60 0)`}>
        <use href="/art/teacher.svg#arms" style={{ clipPath: clipNearSide(50) }} />
      </g>
      <g transform={`translate(60 0) scale(${legs} 1) translate(-60 0)`}>
        <use href="/art/teacher.svg#legs" />
      </g>
      <g transform={`translate(${60 - 2 * turn} ${dip}) scale(${torso} 1) translate(-60 0)`}>
        <use href="/art/teacher.svg#shirt" style={{ clipPath: clipNearSide(18) }} />
        <use href="/art/teacher.svg#belt" />
        <use href="/art/teacher.svg#buckle" x={-13 * turn} />
        <use href="/art/teacher.svg#collar" />
      </g>
      {release > 0 && (
        <g transform={`translate(60 0) scale(${direction} 1)`}>
          <image
            href="/art/teacher-arm.svg"
            width="44"
            height="112"
            x={16 - release * 21}
            y="102"
            transform={`rotate(${14 - release * 12} ${36 - release * 21} 125)`}
          />
        </g>
      )}
      {t > 0.7 ? (
        <use
          href="/art/teacher-side.svg#profile"
          transform={`translate(60 ${-4 - pivot * 6}) scale(${direction} 1) translate(-85 0)`}
        />
      ) : (
        <g transform={`translate(${6.18 - 3 * head} ${dip - 4 * pivot})`}>
          <use href="/art/teacher.svg#skin" />
          <use href="/art/teacher.svg#eyes" transform={`translate(${shift} 0) scale(${gaze} 1)`} />
          <use href="/art/teacher.svg#hair" x={-3 * head} />
          <use
            href="/art/teacher.svg#glasses"
            transform={`translate(${shift} 0) scale(${gaze} 1)`}
          />
          <use href="/art/teacher.svg#strand" x={-3 * head} />
        </g>
      )}
    </svg>
  )
}
