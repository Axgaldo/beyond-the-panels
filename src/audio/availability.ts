import { allAudioSlotIds, trackSourceById } from './catalog'

/**
 * Lightweight HEAD probe so the UI can show "add audio" on empty slots without
 * waiting for a failed playback. Never downloads the audio itself.
 */
export async function checkAudioAvailability(
  localIds: readonly string[],
): Promise<Record<string, boolean>> {
  const local = new Set(localIds)
  const entries = await Promise.all(
    allAudioSlotIds().map(async (id): Promise<[string, boolean]> => {
      if (local.has(id)) return [id, true]
      const url = trackSourceById(id)
      if (!url) return [id, false]
      try {
        const response = await fetch(url, { method: 'HEAD', cache: 'no-store' })
        const type = response.headers.get('content-type') ?? ''
        return [id, response.ok && !type.includes('text/html')]
      } catch {
        return [id, false]
      }
    }),
  )
  return Object.fromEntries(entries)
}
