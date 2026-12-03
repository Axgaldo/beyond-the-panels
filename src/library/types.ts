import type { ComicSuggestion } from '@shared/types'

/**
 * The comic library — a catalog of the reader's own collection, never a
 * reader of full comic files (AGENTS §20.1). Metadata plus the reader's own
 * cover photo; the Watcher uses entries as reliable, reader-confirmed context
 * for comic-linked conversations.
 */

export type EditionFormat = 'single' | 'trade' | 'omnibus' | 'manga'

export const EDITION_FORMATS: readonly EditionFormat[] = ['single', 'trade', 'omnibus', 'manga']

export const FORMAT_KEYS: Record<EditionFormat, string> = {
  single: 'form.format.single',
  trade: 'form.format.trade',
  omnibus: 'form.format.omnibus',
  manga: 'form.format.manga',
}

export type ArtistRole = 'writer' | 'artist' | 'inker' | 'other'

export const ARTIST_ROLES: readonly ArtistRole[] = ['writer', 'artist', 'inker', 'other']

export const ROLE_KEYS: Record<ArtistRole, string> = {
  writer: 'form.role.writer',
  artist: 'form.role.artist',
  inker: 'form.role.inker',
  other: 'form.role.other',
}

export interface ComicArtist {
  name: string
  role: ArtistRole
}

export interface ComicEntry {
  id: string
  title: string
  year?: number
  /** Artists with roles; several allowed (guionista/dibujante/tinta/otro). */
  artists: ComicArtist[]
  /** Publisher of THIS edition (e.g. Panini), not the original one. */
  publisher?: string
  /** Serie o colección editorial de la edición. */
  series?: string
  characters: string[]
  format: EditionFormat
  isbn?: string
  /** Notas propias; el Vigilante las usa como contexto. */
  notes?: string
  /** La obra original que contiene esta edición, para el Vigilante. */
  originalSeries?: string
  createdAt: number
  updatedAt: number
}

export type { ComicSuggestion }

export function createComicId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `comic-${crypto.randomUUID()}`
  }
  return `comic-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/**
 * Normalises a scanned or typed ISBN (EAN-13/ISBN-13 or ISBN-10).
 * Returns '' when the input is not a plausible ISBN — never a partial guess.
 */
export function normalizeIsbn(raw: string): string {
  const clean = raw.replace(/[\s-]/g, '').toUpperCase()
  return /^(97[89]\d{10}|\d{9}[\dX])$/.test(clean) ? clean : ''
}
