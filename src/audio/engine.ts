import { CROSSFADE_SECONDS } from './catalog'

/**
 * The Audio Engine is a module-level singleton, deliberately outside React.
 * Route changes never touch it, so music and ambience survive navigation.
 *
 * HTMLAudioElement is used (rather than Web Audio buffers) so long tracks can
 * stream progressively instead of being fully decoded in memory.
 */

export type MusicStatus = 'idle' | 'loading' | 'playing' | 'paused'

export interface EngineSnapshot {
  musicTrackId: string | null
  musicStatus: MusicStatus
  loadingTrackId: string | null
  musicVolume: number
  masterVolume: number
  muted: boolean
  ambience: Record<string, number>
  missing: string[]
}

type Listener = (snapshot: EngineSnapshot) => void

interface Deck {
  el: HTMLAudioElement
  trackId: string | null
  gain: number
  token: number
  fadeTimer: number | null
  readyHandler: (() => void) | null
  errorHandler: (() => void) | null
  timeout: number | null
}

interface Layer {
  el: HTMLAudioElement
  id: string
  gain: number
  target: number
  fadeTimer: number | null
  readyHandler: (() => void) | null
  errorHandler: (() => void) | null
  timeout: number | null
}

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))
const EASING_MS = 40

function isAutoplayBlock(error: unknown): boolean {
  return error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'AbortError')
}

function createAudio(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null
  const audio = new Audio()
  audio.preload = 'auto'
  audio.loop = true
  audio.crossOrigin = 'anonymous'
  return audio
}

function createDeck(): Deck | null {
  const el = createAudio()
  if (!el) return null
  return {
    el,
    trackId: null,
    gain: 0,
    token: 0,
    fadeTimer: null,
    readyHandler: null,
    errorHandler: null,
    timeout: null,
  }
}

export class AudioEngine {
  private decks: Array<Deck | null>
  private activeDeck = 0
  private layers = new Map<string, Layer>()
  private masterVolume = 0.8
  private musicVolume = 0.7
  private muted = false
  private musicTrackId: string | null = null
  private musicStatus: MusicStatus = 'idle'
  private loadingTrackId: string | null = null
  private listeners = new Set<Listener>()
  private missing = new Set<string>()
  private lastNonZeroMaster = 0.8
  private lastNonZeroMusic = 0.7

  constructor() {
    this.decks = [createDeck(), createDeck()]
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    listener(this.snapshot())
    return () => this.listeners.delete(listener)
  }

  snapshot(): EngineSnapshot {
    return {
      musicTrackId: this.musicTrackId,
      musicStatus: this.musicStatus,
      loadingTrackId: this.loadingTrackId,
      musicVolume: this.musicVolume,
      masterVolume: this.masterVolume,
      muted: this.muted,
      ambience: Object.fromEntries([...this.layers.entries()].map(([id, layer]) => [id, layer.target])),
      missing: [...this.missing],
    }
  }

  private emit(): void {
    const snapshot = this.snapshot()
    for (const listener of this.listeners) listener(snapshot)
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = clamp(volume)
    if (this.masterVolume > 0) this.lastNonZeroMaster = this.masterVolume
    this.applyAllVolumes()
    this.emit()
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = clamp(volume)
    if (this.musicVolume > 0) this.lastNonZeroMusic = this.musicVolume
    const deck = this.decks[this.activeDeck]
    if (deck && this.musicStatus !== 'loading') {
      this.rampGain(deck, deck.gain, this.musicVolume, 120)
    }
    this.emit()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (!muted && this.masterVolume === 0) this.masterVolume = this.lastNonZeroMaster
    if (!muted && this.musicVolume === 0) this.musicVolume = this.lastNonZeroMusic
    this.applyAllVolumes()
    this.emit()
  }

  async playMusic(trackId: string, url: string, options: { force?: boolean } = {}): Promise<void> {
    if (this.musicTrackId === trackId && !options.force) {
      const deck = this.decks[this.activeDeck]
      if (deck && this.musicStatus === 'paused') {
        deck.el.currentTime = 0
        await this.resumeDeck(deck, trackId)
      }
      return
    }

    const nextIndex = this.musicTrackId === null ? this.activeDeck : 1 - this.activeDeck
    const next = this.decks[nextIndex]
    if (!next) return
    const current = this.decks[this.activeDeck]
    const token = ++next.token

    this.detachDeck(next)
    next.trackId = trackId
    next.gain = 0
    next.el.volume = 0
    next.el.src = url
    next.el.loop = true
    next.el.preload = 'auto'
    this.loadingTrackId = trackId
    this.musicStatus = current && !current.el.paused ? 'playing' : 'loading'
    this.emit()

    const startPlayback = async () => {
      if (next.token !== token) return
      this.clearDeckTimeout(next)
      try {
        await next.el.play()
        if (next.token !== token) return
        this.activeDeck = nextIndex
        this.musicTrackId = trackId
        this.musicStatus = 'playing'
        this.loadingTrackId = null
        this.missing.delete(trackId)
        this.rampGain(next, 0, this.musicVolume, CROSSFADE_SECONDS * 1000)
        if (current && current !== next) {
          this.rampGain(current, current.gain, 0, CROSSFADE_SECONDS * 1000, () => {
            current.el.pause()
            current.trackId = null
          })
        }
        this.emit()
      } catch (error) {
        if (next.token !== token) return
        this.loadingTrackId = null
        if (isAutoplayBlock(error)) {
          // Browsers require a gesture; this is not a missing asset.
          this.musicStatus = 'paused'
          this.emit()
          return
        }
        this.markMissing(trackId)
        this.musicStatus =
          current && !current.el.paused ? 'playing' : this.musicTrackId ? 'paused' : 'idle'
        this.emit()
      }
    }

    next.readyHandler = () => void startPlayback()
    next.errorHandler = () => {
      if (next.token !== token) return
      this.markMissing(trackId)
      this.loadingTrackId = null
      this.musicStatus =
        current && !current.el.paused ? 'playing' : this.musicTrackId ? 'paused' : 'idle'
      this.emit()
    }
    next.el.addEventListener('canplay', next.readyHandler, { once: true })
    next.el.addEventListener('error', next.errorHandler)
    next.timeout = window.setTimeout(() => {
      if (next.token === token && next.el.readyState < 2) next.errorHandler?.()
    }, 20_000)

    next.el.load()
  }

  private async resumeDeck(deck: Deck, trackId: string): Promise<void> {
    try {
      await deck.el.play()
      this.musicTrackId = trackId
      this.musicStatus = 'playing'
      this.missing.delete(trackId)
      this.rampGain(deck, deck.gain, this.musicVolume, 600)
      this.emit()
    } catch {
      this.markMissing(trackId)
      this.musicStatus = 'paused'
      this.emit()
    }
  }

  pauseMusic(): void {
    const deck = this.decks[this.activeDeck]
    if (!deck || !this.musicTrackId) return
    this.rampGain(deck, deck.gain, 0, 500, () => {
      deck.el.pause()
    })
    this.musicStatus = 'paused'
    this.emit()
  }

  stopMusic(): void {
    for (const deck of this.decks) {
      if (!deck) continue
      deck.token += 1
      this.rampGain(deck, deck.gain, 0, 500, () => {
        deck.el.pause()
        deck.el.removeAttribute('src')
        deck.el.load()
        deck.trackId = null
      })
    }
    this.musicTrackId = null
    this.musicStatus = 'idle'
    this.loadingTrackId = null
    this.emit()
  }

  async playAmbience(id: string, url: string, volume: number, options: { force?: boolean } = {}): Promise<void> {
    const existing = this.layers.get(id)
    if (existing && !options.force) {
      if (existing.el.paused) {
        try {
          await existing.el.play()
        } catch {
          this.markMissing(id)
          return
        }
      }
      this.rampGain(existing, existing.gain, clamp(volume, 0, 1), 400)
      existing.target = clamp(volume, 0, 1)
      this.emit()
      return
    }
    if (existing) this.destroyLayer(id)

    const el = createAudio()
    if (!el) return
    const targetVolume = clamp(volume, 0, 1)
    const layer: Layer = {
      el,
      id,
      gain: 0,
      target: targetVolume,
      fadeTimer: null,
      readyHandler: null,
      errorHandler: null,
      timeout: null,
    }
    el.src = url
    el.loop = true
    el.volume = 0

    layer.errorHandler = () => {
      this.markMissing(id)
      this.destroyLayer(id)
      this.emit()
    }
    layer.readyHandler = () => {
      this.clearLayerTimeout(layer)
      void el
        .play()
        .then(() => {
          this.missing.delete(id)
          this.rampGain(layer, 0, clamp(volume, 0, 1), 900)
          this.emit()
        })
        .catch((error) => {
          if (isAutoplayBlock(error)) {
            this.emit()
            return
          }
          this.markMissing(id)
          this.destroyLayer(id)
          this.emit()
        })
    }
    el.addEventListener('canplay', layer.readyHandler, { once: true })
    el.addEventListener('error', layer.errorHandler)
    layer.timeout = window.setTimeout(() => {
      if (el.readyState < 2) layer.errorHandler?.()
    }, 20_000)

    this.layers.set(id, layer)
    el.load()
    this.emit()
  }

  setAmbienceVolume(id: string, volume: number, url?: string): void {
    const target = clamp(volume)
    const layer = this.layers.get(id)
    if (!layer) {
      if (target > 0.01 && url) void this.playAmbience(id, url, target)
      return
    }
    if (target <= 0.01) {
      this.fadeOutLayer(id)
      return
    }
    layer.target = target
    if (layer.el.paused) {
      void layer.el.play().catch((error) => {
        if (!isAutoplayBlock(error)) this.markMissing(id)
        this.emit()
      })
    }
    this.rampGain(layer, layer.gain, target, 300)
    this.emit()
  }

  stopAmbience(id: string): void {
    this.fadeOutLayer(id)
  }

  private fadeOutLayer(id: string): void {
    const layer = this.layers.get(id)
    if (!layer) return
    layer.target = 0
    this.rampGain(layer, layer.gain, 0, 500, () => this.destroyLayer(id))
    this.emit()
  }

  stopAll(): void {
    this.stopMusic()
    for (const id of [...this.layers.keys()]) this.fadeOutLayer(id)
  }

  private destroyLayer(id: string): void {
    const layer = this.layers.get(id)
    if (!layer) return
    this.clearLayerTimeout(layer)
    this.detachLayer(layer)
    layer.el.pause()
    layer.el.removeAttribute('src')
    layer.el.load()
    this.layers.delete(id)
    this.emit()
  }

  private rampGain(
    target: Deck | Layer,
    from: number,
    to: number,
    durationMs: number,
    onDone?: () => void,
  ): void {
    const isDeck = 'token' in target
    const start = performance.now()
    const startGain = Number.isFinite(from) ? from : target.gain
    const endGain = clamp(to)
    if (durationMs <= 0) {
      target.gain = endGain
      target.el.volume = this.effective(target.gain)
      onDone?.()
      return
    }

    const existing = isDeck ? (target as Deck).fadeTimer : (target as Layer).fadeTimer
    if (existing) window.clearInterval(existing)

    const timer = window.setInterval(() => {
      const progress = Math.min(1, (performance.now() - start) / durationMs)
      const eased = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2
      target.gain = startGain + (endGain - startGain) * eased
      target.el.volume = this.effective(target.gain)
      if (progress >= 1) {
        window.clearInterval(timer)
        if (isDeck) (target as Deck).fadeTimer = null
        else (target as Layer).fadeTimer = null
        target.gain = endGain
        target.el.volume = this.effective(endGain)
        onDone?.()
        this.emit()
      }
    }, EASING_MS)

    if (isDeck) (target as Deck).fadeTimer = timer
    else (target as Layer).fadeTimer = timer
  }

  private effective(gain: number): number {
    return clamp(gain * this.masterVolume * (this.muted ? 0 : 1))
  }

  private applyAllVolumes(): void {
    for (const deck of this.decks) {
      if (deck) deck.el.volume = this.effective(deck.gain)
    }
    for (const layer of this.layers.values()) layer.el.volume = this.effective(layer.gain)
  }

  private markMissing(id: string): void {
    this.missing.add(id)
  }

  private detachDeck(deck: Deck): void {
    this.clearDeckTimeout(deck)
    if (deck.readyHandler) deck.el.removeEventListener('canplay', deck.readyHandler)
    if (deck.errorHandler) deck.el.removeEventListener('error', deck.errorHandler)
    if (deck.fadeTimer) window.clearInterval(deck.fadeTimer)
    deck.fadeTimer = null
  }

  private detachLayer(layer: Layer): void {
    if (layer.fadeTimer) window.clearInterval(layer.fadeTimer)
    layer.fadeTimer = null
    if (layer.readyHandler) layer.el.removeEventListener('canplay', layer.readyHandler)
    if (layer.errorHandler) layer.el.removeEventListener('error', layer.errorHandler)
  }

  private clearDeckTimeout(deck: Deck): void {
    if (deck.timeout) window.clearTimeout(deck.timeout)
    deck.timeout = null
  }

  private clearLayerTimeout(layer: Layer): void {
    if (layer.timeout) window.clearTimeout(layer.timeout)
    layer.timeout = null
  }

  /** Test/debug helper: whether a slot previously failed to load. */
  isMissing(id: string): boolean {
    return this.missing.has(id)
  }

  /** Development-only introspection used by runtime checks. */
  debugState(): Record<string, unknown> {
    return {
      musicTrackId: this.musicTrackId,
      musicStatus: this.musicStatus,
      loadingTrackId: this.loadingTrackId,
      activeDeck: this.activeDeck,
      decks: this.decks.map((deck) =>
        deck
          ? {
              trackId: deck.trackId,
              paused: deck.el.paused,
              readyState: deck.el.readyState,
              volume: Number(deck.el.volume.toFixed(3)),
              gain: Number(deck.gain.toFixed(3)),
              src: deck.el.currentSrc.split('/').slice(-1)[0],
              mediaError: deck.el.error?.code ?? null,
            }
          : null,
      ),
      layers: [...this.layers.values()].map((layer) => ({
        id: layer.id,
        paused: layer.el.paused,
        readyState: layer.el.readyState,
        volume: Number(layer.el.volume.toFixed(3)),
        gain: Number(layer.gain.toFixed(3)),
        target: layer.target,
        mediaError: layer.el.error?.code ?? null,
      })),
    }
  }
}

export const audioEngine = new AudioEngine()

if (import.meta.env.DEV && typeof window !== 'undefined') {
  ;(window as Window & { __btpAudio?: AudioEngine }).__btpAudio = audioEngine
}
