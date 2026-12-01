/**
 * Global backdrop. The comic identity now comes from type, borders and colour
 * blocks, not from textured skies or stacked decorations.
 */
export function CosmicBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
      <div className="absolute inset-0 bg-[#09080d]" />
      <div className="absolute inset-0 bg-[radial-gradient(900px_480px_at_82%_-12%,rgba(255,205,74,0.055),transparent_68%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(700px_420px_at_0%_100%,rgba(255,92,157,0.035),transparent_70%)]" />
    </div>
  )
}
