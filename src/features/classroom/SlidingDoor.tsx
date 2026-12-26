export function SlidingDoor() {
  return (
    <div
      className="pointer-events-none absolute top-[249px] left-[1794px] h-[480px] w-[198px]"
      aria-hidden
    >
      <img
        className="absolute top-[12px] left-[10px]"
        src="/art/door-frame.svg"
        width="96"
        alt=""
      />
      <img
        className="absolute top-[18px] left-[16px]"
        src="/art/door-panel.svg"
        width="83"
        alt=""
      />
      <img className="absolute top-2 left-[7px]" src="/art/door-rail.svg" width="181" alt="" />
    </div>
  )
}
