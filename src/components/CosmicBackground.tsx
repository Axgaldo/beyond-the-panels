/**
 * Global comic-paper backdrop: flat ink, halftone dots, a sunburst and a couple
 * of oversized flat shapes. Deliberately not a starfield anymore — The Watcher
 * brings its own cosmic zone.
 */
export function CosmicBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-[#08070c]" />
      <div className="absolute inset-0 halftone opacity-70" />

      <div className="absolute -right-32 -top-40 h-[620px] w-[620px] rounded-full border-2 border-star/[0.07]" />
      <div className="absolute -right-20 -top-28 h-[480px] w-[480px] rounded-full border border-star/[0.05]" />
      <div className="absolute right-[6%] top-[8%] h-40 w-40 rounded-full bg-comic-yellow/[0.07]" />
      <div className="absolute left-[-9rem] top-[38%] h-[420px] w-[420px] rounded-full bg-comic-red/[0.055]" />

      <div className="comic-burst right-[-14rem] top-[-16rem] opacity-[0.055]" />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(135deg,transparent_0px,transparent_46px,rgba(247,240,226,0.028)_47px,transparent_48px)]" />

      <div className="absolute inset-x-0 top-0 h-1.5 opacity-40 comic-panel-strip" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_0%,rgba(8,7,12,0.1)_55%,rgba(8,7,12,0.7)_100%)]" />
    </div>
  )
}
