/**
 * Public audio catalogue. Personal files are stored separately in IndexedDB
 * and can be selected by any saved preset without being uploaded or bundled.
 */

export const MUSIC_CATEGORIES = [
  'tension',
  'drama',
  'comedy',
  'epic',
  'mystery',
  'adventure',
] as const

export type MusicCategory = (typeof MUSIC_CATEGORIES)[number]

export interface MusicTrack {
  id: string
  title: string
  category: MusicCategory
  file: string
  accent: string
}

export interface AmbienceLayer {
  id: string
  nameKey: `audio.layer.${string}`
  descriptionKey: `audio.layer.${string}.desc`
  file: string
  image: string
  /** Accent used for borders, shadows and overlays. */
  color: string
  glyph: string
}

export const MUSIC_CATEGORY_COLORS: Record<MusicCategory, string> = {
  tension: '#ff5c5c',
  drama: '#c084fc',
  comedy: '#ffcd4a',
  epic: '#5ee7df',
  mystery: '#8d7bff',
  adventure: '#6ee7a0',
}

export interface AudioPreset {
  id: string
  name: string
  description: string
  musicId: string | null
  ambience: Array<{ id: string; volume: number }>
  /** Optional original scene art; otherwise the first ambience layer is used. */
  image?: string
}

export const MUSIC_TRACKS: readonly MusicTrack[] = [
  {
    id: 'tension-unseen-pressure',
    title: 'Unseen Pressure',
    category: 'tension',
    file: 'audio/music/tension-unseen-pressure.mp3',
    accent: '#8b7bff',
  },
  {
    id: 'tension-blacksite',
    title: 'Blacksite',
    category: 'tension',
    file: 'audio/music/tension-blacksite.mp3',
    accent: '#6d7cff',
  },
  {
    id: 'drama-weight-of-worlds',
    title: 'The Weight of Worlds',
    category: 'drama',
    file: 'audio/music/drama-weight-of-worlds.mp3',
    accent: '#c084fc',
  },
  {
    id: 'drama-distant-orbit',
    title: 'Distant Orbit',
    category: 'drama',
    file: 'audio/music/drama-distant-orbit.mp3',
    accent: '#a78bfa',
  },
  {
    id: 'comedy-cosmic-mishap',
    title: 'Cosmic Mishap',
    category: 'comedy',
    file: 'audio/music/comedy-cosmic-mishap.mp3',
    accent: '#f0abfc',
  },
  {
    id: 'comedy-starlight-farce',
    title: 'Starlight Farce',
    category: 'comedy',
    file: 'audio/music/comedy-starlight-farce.mp3',
    accent: '#e879f9',
  },
  {
    id: 'epic-ascent-beyond',
    title: 'Ascent Beyond',
    category: 'epic',
    file: 'audio/music/epic-ascent-beyond.mp3',
    accent: '#67e8f9',
  },
  {
    id: 'epic-last-horizon',
    title: 'The Last Horizon',
    category: 'epic',
    file: 'audio/music/epic-last-horizon.mp3',
    accent: '#38bdf8',
  },
  {
    id: 'mystery-glass-nebula',
    title: 'Glass Nebula',
    category: 'mystery',
    file: 'audio/music/mystery-glass-nebula.mp3',
    accent: '#818cf8',
  },
  {
    id: 'mystery-signal-unknown',
    title: 'Signal Unknown',
    category: 'mystery',
    file: 'audio/music/mystery-signal-unknown.mp3',
    accent: '#6366f1',
  },
  {
    id: 'adventure-vector-prime',
    title: 'Vector Prime',
    category: 'adventure',
    file: 'audio/music/adventure-vector-prime.mp3',
    accent: '#5eead4',
  },
  {
    id: 'adventure-long-way-home',
    title: 'Long Way Home',
    category: 'adventure',
    file: 'audio/music/adventure-long-way-home.mp3',
    accent: '#2dd4bf',
  },
]

export const AMBIENCE_LAYERS: readonly AmbienceLayer[] = [
  {
    id: 'ambience-rain',
    nameKey: 'audio.layer.rain',
    descriptionKey: 'audio.layer.rain.desc',
    file: 'audio/ambience/rain.mp3',
    image: 'images/ambience/rain.webp',
    color: '#4f9dff',
    glyph: 'rain',
  },
  {
    id: 'ambience-fire',
    nameKey: 'audio.layer.fire',
    descriptionKey: 'audio.layer.fire.desc',
    file: 'audio/ambience/fire.mp3',
    image: 'images/ambience/fire.webp',
    color: '#ff6b35',
    glyph: 'fire',
  },
  {
    id: 'ambience-wind',
    nameKey: 'audio.layer.wind',
    descriptionKey: 'audio.layer.wind.desc',
    file: 'audio/ambience/wind.mp3',
    image: 'images/ambience/wind.webp',
    color: '#5ee7df',
    glyph: 'wind',
  },
  {
    id: 'ambience-forest',
    nameKey: 'audio.layer.forest',
    descriptionKey: 'audio.layer.forest.desc',
    file: 'audio/ambience/forest.mp3',
    image: 'images/ambience/forest.webp',
    color: '#6ee7a0',
    glyph: 'forest',
  },
  {
    id: 'ambience-city',
    nameKey: 'audio.layer.city',
    descriptionKey: 'audio.layer.city.desc',
    file: 'audio/ambience/city.mp3',
    image: 'images/ambience/city.webp',
    color: '#b18cff',
    glyph: 'city',
  },
  {
    id: 'ambience-space',
    nameKey: 'audio.layer.space',
    descriptionKey: 'audio.layer.space.desc',
    file: 'audio/ambience/space.mp3',
    image: 'images/ambience/space.webp',
    color: '#ff5c9d',
    glyph: 'space',
  },
]

export const AUDIO_PRESETS: readonly AudioPreset[] = [
  {
    id: 'council',
    name: 'Consejo de mundos',
    description: 'Drama, espacio exterior y viento.',
    image: 'images/presets/council-tile.webp',
    musicId: 'drama-weight-of-worlds',
    ambience: [
      { id: 'ambience-space', volume: 0.5 },
      { id: 'ambience-wind', volume: 0.3 },
    ],
  },
  {
    id: 'storm',
    name: 'Tormenta en el confín',
    description: 'Tensión, lluvia y viento lejano.',
    image: 'images/presets/storm-tile.webp',
    musicId: 'tension-unseen-pressure',
    ambience: [
      { id: 'ambience-rain', volume: 0.6 },
      { id: 'ambience-wind', volume: 0.25 },
    ],
  },
  {
    id: 'campfire',
    name: 'Interludio junto al fuego',
    description: 'Fuego cálido entre árboles.',
    image: 'images/presets/campfire-tile.webp',
    musicId: 'comedy-cosmic-mishap',
    ambience: [
      { id: 'ambience-fire', volume: 0.6 },
      { id: 'ambience-forest', volume: 0.35 },
    ],
  },
  {
    id: 'ascent',
    name: 'Ascensión',
    description: 'Épico, viento y espacio.',
    image: 'images/presets/ascent-tile.webp',
    musicId: 'epic-ascent-beyond',
    ambience: [
      { id: 'ambience-wind', volume: 0.4 },
      { id: 'ambience-space', volume: 0.35 },
    ],
  },
  {
    id: 'investigation',
    name: 'La investigación silenciosa',
    description: 'Misterio, ciudad y lluvia.',
    image: 'images/presets/investigation-tile.webp',
    musicId: 'mystery-glass-nebula',
    ambience: [
      { id: 'ambience-city', volume: 0.45 },
      { id: 'ambience-rain', volume: 0.4 },
    ],
  },
  {
    id: 'frontier',
    name: 'Frontera lejana',
    description: 'Aventura, bosque y viento.',
    image: 'images/presets/frontier-tile.webp',
    musicId: 'adventure-vector-prime',
    ambience: [
      { id: 'ambience-forest', volume: 0.45 },
      { id: 'ambience-wind', volume: 0.3 },
    ],
  },
]

export const MUSIC_BY_ID = new Map(MUSIC_TRACKS.map((track) => [track.id, track]))
export const AMBIENCE_BY_ID = new Map(AMBIENCE_LAYERS.map((layer) => [layer.id, layer]))
export const PRESET_BY_ID = new Map(AUDIO_PRESETS.map((preset) => [preset.id, preset]))

export const CROSSFADE_SECONDS = 2.8

export function publicAssetUrl(file: string): string {
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`
  return `${base}${file}`
}

export function trackSourceById(id: string): string | undefined {
  const music = MUSIC_BY_ID.get(id)
  if (music) return publicAssetUrl(music.file)
  const layer = AMBIENCE_BY_ID.get(id)
  if (layer) return publicAssetUrl(layer.file)
  return undefined
}

export function allAudioSlotIds(): string[] {
  return [...MUSIC_TRACKS.map((track) => track.id), ...AMBIENCE_LAYERS.map((layer) => layer.id)]
}
