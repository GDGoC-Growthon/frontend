// The panel moves towards the viewer along the right wall.
export const panelEdge = (open: number) => 1794 + 16 + 79 * open

export function SlidingDoor({ open = 0 }: { open?: number }) {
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
        className="absolute origin-top-left"
        style={{
          transform: `translate(${panelEdge(open) - 1794}px, ${18.16 + 18.96 * open}px) scale(${0.917 + 0.083 * open})`,
        }}
        src="/art/door-panel.svg"
        width="90"
        alt=""
      />
      <img className="absolute top-2 left-[7px]" src="/art/door-rail.svg" width="181" alt="" />
    </div>
  )
}
