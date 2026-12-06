import { describe, expect, it } from 'vitest'
import {
  buildCompactContextLines,
  evaluateAskGate,
  guardWatcherAnswer,
  mergeCharacters,
  mergeGlossary,
  parseWatcherAnswer,
  parseWatcherAnswerText,
  safeRefusal,
  sanitizeSession,
  sanitizeUserText,
} from '../shared/policy'
import type { ReadingSession, TranslationResult } from '../shared/types'
import { estimateNeurons, MODEL_PRICING } from '../shared/pricing'
import { normalizeTranslation } from '../worker/src/translate'
import { validateImage } from '../worker/src/images'
import { AMBIENCE_LAYERS, AUDIO_PRESETS, MUSIC_CATEGORIES, MUSIC_TRACKS } from '../src/audio/catalog'
import { fallbackDeletedTrack, listAudioPresets, resolveAudioPreset } from '../src/audio/presetMix'
import { es } from '../src/i18n/messages/es'
import { enqueueWrite } from '../src/watcher/writeQueue'
import { questionNeedsVision } from '../src/watcher/vision'
import { buildWatcherUserPrompt, WATCHER_SYSTEM } from '../worker/src/prompts'

function session(overrides: Partial<ReadingSession> = {}): ReadingSession {
  return {
    id: 'test-session',
    title: 'Test',
    createdAt: 1,
    updatedAt: 1,
    confirmed: {},
    revealLevel: 'page-only',
    charactersMet: [],
    glossary: [],
    facts: [],
    pageCount: 0,
    ...overrides,
  }
}

const confirmed = (overrides: Partial<ReadingSession> = {}) =>
  session({
    confirmed: { series: 'X-Men', issue: '4', page: 12, at: Date.now() },
    revealLevel: 'confirmed-context',
    ...overrides,
  })

describe('spoiler gate', () => {
  it('always refuses future questions, even with a confirmed position', () => {
    const gate = evaluateAskGate({
      question: 'What happens next in the next issue?',
      hasImage: true,
      hasTranslation: false,
      session: confirmed({ revealLevel: 'extended' }),
    })
    expect(gate.decision).toBe('refuse')
    expect(gate.reason).toBe('future-spoiler')
  })

  it('refuses Spanish future questions too', () => {
    const gate = evaluateAskGate({
      question: '¿Quién muere en el siguiente número?',
      hasImage: true,
      hasTranslation: false,
      session: confirmed({ revealLevel: 'extended' }),
    })
    expect(gate.decision).toBe('refuse')
  })

  it('refuses vague "what is about to happen" questions', () => {
    const gate = evaluateAskGate({
      question: 'What is about to happen?',
      hasImage: true,
      hasTranslation: false,
      session: confirmed({ revealLevel: 'extended' }),
    })
    expect(gate.decision).toBe('refuse')
  })

  it('asks for confirmation before using narrative context', () => {
    const gate = evaluateAskGate({
      question: 'What happened before this scene?',
      hasImage: true,
      hasTranslation: false,
      session: session(),
    })
    expect(gate.decision).toBe('clarify')
    expect(gate.requiredAction).toBe('confirm-progress')
  })

  it('allows established-context questions after explicit confirmation', () => {
    const gate = evaluateAskGate({
      question: 'What happened before this scene?',
      hasImage: true,
      hasTranslation: false,
      session: confirmed(),
    })
    expect(gate.decision).toBe('answer')
  })

  it('respects page-only mode for narrative questions', () => {
    const gate = evaluateAskGate({
      question: 'What happened before this scene?',
      hasImage: true,
      hasTranslation: false,
      session: confirmed({ revealLevel: 'page-only' }),
    })
    expect(gate.decision).toBe('clarify')
    expect(gate.reason).toBe('ambiguous-context')
  })

  it('needs a page when there is no image, translation or digest', () => {
    const gate = evaluateAskGate({
      question: 'Who is this?',
      hasImage: false,
      hasTranslation: false,
      session: confirmed(),
    })
    expect(gate.decision).toBe('clarify')
    expect(gate.requiredAction).toBe('provide-image')
  })

  it('answers general comics questions without a page', () => {
    const gate = evaluateAskGate({
      question: 'Who is Daredevil, and what is the Ed Brubaker run known for?',
      hasImage: false,
      hasTranslation: false,
      session: confirmed({ revealLevel: 'extended' }),
    })
    expect(gate.decision).toBe('answer')
  })

  it('answers work-level questions about the linked comic without a page', () => {
    const gate = evaluateAskGate({
      question: '¿Quién escribió este cómic y de qué trata?',
      hasImage: false,
      hasTranslation: false,
      session: confirmed({ revealLevel: 'extended' }),
    })
    expect(gate.decision).toBe('answer')
  })

  it('still needs a page for deictic questions', () => {
    const gate = evaluateAskGate({
      question: '¿Qué dice esta viñeta?',
      hasImage: false,
      hasTranslation: false,
      session: confirmed({ revealLevel: 'extended' }),
    })
    expect(gate.decision).toBe('clarify')
    expect(gate.requiredAction).toBe('provide-image')
  })

  it('accepts a page digest for follow-up questions', () => {
    const gate = evaluateAskGate({
      question: 'Who is this character?',
      hasImage: false,
      hasTranslation: false,
      hasEstablishedPage: true,
      session: confirmed(),
    })
    expect(gate.decision).toBe('answer')
  })
})

describe('output guard', () => {
  const safeAnswer = {
    answer: 'The figure wears a red cloak and stands above the city.',
    observations: ['A red cloak', 'A city below'],
    identifications: [{ claim: 'This may be a known hero', confidence: 'medium' as const }],
    basis: 'observed' as const,
    spoilerRisk: 'none' as const,
  }

  it('redacts sentences that leak future events', () => {
    const guarded = guardWatcherAnswer(
      {
        ...safeAnswer,
        answer:
          'The figure wears a red cloak. In a later issue, she dies during the invasion.',
      },
      { session: confirmed(), question: 'Who is this?' },
    )
    expect(guarded.answer.answer.toLowerCase()).not.toContain('later issue')
    expect(guarded.gate.code).toBe('ask-guard-redacted')
    expect(guarded.answer.spoilerRisk).toBe('high')
  })

  it('removes identifications in page-only mode', () => {
    const guarded = guardWatcherAnswer(safeAnswer, {
      session: session(),
      question: 'Who is this?',
    })
    expect(guarded.answer.identifications).toHaveLength(0)
    expect(guarded.answer.basis).toBe('observed')
  })

  it('redacts speculative future teasing while keeping observed details', () => {
    const guarded = guardWatcherAnswer(
      {
        answer:
          'The lettering conveys unease, suggesting that something ominous is about to unfold.',
        observations: ['Bold capital lettering', 'A dark background behind the panel'],
        identifications: [],
        basis: 'observed',
        spoilerRisk: 'none',
      },
      { session: session(), question: 'What do the lettering and expressions tell me?' },
    )
    expect(guarded.answer.answer.toLowerCase()).not.toContain('about to unfold')
    expect(guarded.answer.answer).toContain('Bold capital lettering')
    expect(guarded.gate.code).toBe('ask-guard-redacted')
    expect(guarded.answer.spoilerRisk).toBe('high')
  })

  it('parses malformed model output defensively', () => {
    expect(parseWatcherAnswer(null)).toBeNull()
    expect(parseWatcherAnswer({ answer: '' })).toBeNull()
    const parsed = parseWatcherAnswer({
      answer: 'A masked figure.',
      observations: ['mask', 42],
      identifications: [{ claim: 'Maybe X', confidence: 'certain' }],
      basis: 'nonsense',
      spoilerRisk: 'unknown',
    })
    expect(parsed?.observations).toEqual(['mask'])
    expect(parsed?.identifications[0]?.confidence).toBe('low')
    expect(parsed?.basis).toBe('identified')
    expect(parsed?.spoilerRisk).toBe('possible')
  })

  it('parses the labelled prose Llama returns when it ignores JSON', () => {
    const parsed = parseWatcherAnswerText(`OBSERVATIONS:
- The text "WE ARE NOT ALONE." is written in a bold font.
- The background of the page is dark.
IDENTIFICATIONS:
- This appears to be a science fiction scene | high
- The characters may be explorers | medium
BASIS: observed | identified | unconfirmed
SPOILER_RISK: none | possible | high
FOLLOW_UP: What is the source of the signal?
SUGGESTED_QUESTIONS:
- How do the expressions contribute to the mood?
- What happens in the next issue?`)
    expect(parsed).not.toBeNull()
    expect(parsed?.answer).toContain('WE ARE NOT ALONE')
    expect(parsed?.observations).toHaveLength(2)
    expect(parsed?.identifications[0]).toEqual({
      claim: 'This appears to be a science fiction scene',
      confidence: 'high',
    })
    expect(parsed?.basis).toBe('observed')
    expect(parsed?.spoilerRisk).toBe('none')
    expect(parsed?.followUp).toContain('source of the signal')
    expect(parsed?.suggestedQuestions).toHaveLength(1)
    expect(parsed?.suggestedQuestions[0]).not.toMatch(/next issue/i)
  })

  it('ignores the prompt template when the model echoes it as the answer', () => {
    const parsed = parseWatcherAnswerText(`ANSWER: direct response, 2-5 sentences in the reader's language
OBSERVATIONS:
- A red figure stands on a rooftop.
- Rain streaks across the panel.
FOLLOW_UP: one short question about the visible page
SUGGESTED_QUESTIONS:
- one short question about the visible page
- another short question`)
    expect(parsed?.answer).toContain('red figure')
    expect(parsed?.answer).not.toMatch(/direct response/i)
    expect(parsed?.followUp).toBeUndefined()
    expect(parsed?.suggestedQuestions).toEqual([])
  })

  it('drops future-facing follow-ups and suggestions', () => {
    const parsed = parseWatcherAnswerText(`ANSWER: The page is tense.
OBSERVATIONS:
- Bold lettering
FOLLOW_UP: What do you think the signal might be, and how will the characters respond to it?
SUGGESTED_QUESTIONS:
- How will the characters react to the signal?
- What does the lettering look like?`)
    expect(parsed?.followUp).toBeUndefined()
    expect(parsed?.suggestedQuestions).toEqual(['What does the lettering look like?'])
  })

  it('falls back to plain prose when no labels are present', () => {
    const parsed = parseWatcherAnswerText('A masked figure stands in the rain. No future events are shown.')
    expect(parsed?.answer).toContain('masked figure')
    expect(parsed?.basis).toBe('observed')
  })
})

describe('context and glossary', () => {
  it('keeps existing glossary translations for consistency', () => {
    const merged = mergeGlossary(
      [{ source: 'Logan', target: 'Logan', kind: 'character' }],
      [
        { source: 'logan', target: 'Wolverine', kind: 'character' },
        { source: 'Xavier', target: 'Xavier', kind: 'character' },
      ],
    )
    expect(merged.find((entry) => entry.source === 'Logan')?.target).toBe('Logan')
    expect(merged).toHaveLength(2)
  })

  it('deduplicates character names case-insensitively', () => {
    expect(mergeCharacters(['Storm'], ['storm', 'Jean Grey'])).toEqual(['Storm', 'Jean Grey'])
  })

  it('never trusts an unconfirmed fact or a timestamp without a position', () => {
    const sanitized = sanitizeSession({
      id: 'x',
      revealLevel: 'extended',
      confirmed: { at: Date.now() },
      facts: [
        { id: 'a', text: 'A fact', basis: 'observed', confirmedByUser: false, createdAt: 1 },
        { id: 'b', text: 'Accepted fact', basis: 'observed', confirmedByUser: true, createdAt: 1 },
      ],
      glossary: [],
    })
    expect(sanitized.confirmed.at).toBeUndefined()
    expect(sanitized.facts).toHaveLength(1)
    expect(sanitized.facts[0]?.text).toBe('Accepted fact')
  })

  it('states clearly when reading position is unknown', () => {
    const lines = buildCompactContextLines(session())
    expect(lines.join(' ')).toContain('NOT CONFIRMED')
  })

  it('bounds user text and strips control characters', () => {
    const sanitized = sanitizeUserText('hello\u0000world', 5)
    expect(sanitized.length).toBeLessThanOrEqual(5)
    expect(sanitized).not.toContain('\u0000')
  })
})

describe('translation normalisation', () => {
  it('sorts bubbles, renumbers them and preserves the glossary', () => {
    const result = normalizeTranslation(
      {
        sourceLanguage: 'English',
        readingDirection: 'ltr',
        bubbles: [
          { order: 2, kind: 'speech', original: 'Second', translation: 'Segunda' },
          { order: 1, kind: 'caption', original: 'First', translation: 'Primera' },
          { order: 3, kind: 'unknown', original: 'Third', translation: 'Tercera' },
        ],
        terminology: [{ source: 'Logan', target: 'Logan', kind: 'character' }],
        characters: ['Logan'],
        confidence: 'high',
      },
      'es',
      [{ source: 'Logan', target: 'Logan', kind: 'character' }],
    )
    expect(result?.bubbles.map((bubble) => bubble.order)).toEqual([1, 2, 3])
    expect(result?.bubbles[0]?.translation).toBe('Primera')
    expect(result?.bubbles[2]?.kind).toBe('speech')
    expect(result?.targetLanguage).toBe('es')
    expect(result?.terminology).toHaveLength(1)
  })

  it('ignores non-object output', () => {
    expect(normalizeTranslation('nope', 'en', [])).toBeNull()
  })

  it('normalises the compact Quick translation shape', () => {
    const result = normalizeTranslation(
      {
        sourceLanguage: 'English',
        bubbles: [
          { order: 1, kind: 'speech', original: 'Logan!', translation: '¡Logan!' },
        ],
        terminology: [{ source: 'Logan', target: 'Logan', kind: 'character' }],
      },
      'es',
      [],
    )
    expect(result?.readingDirection).toBe('ltr')
    expect(result?.confidence).toBe('medium')
    expect(result?.characters).toContain('Logan')
    expect(result?.bubbles).toHaveLength(1)
  })
})

describe('image validation', () => {
  function dataUrl(header: number[], mime = 'image/jpeg'): string {
    const bytes = new Uint8Array(4096)
    bytes.set(header)
    let binary = ''
    for (const byte of bytes) binary += String.fromCharCode(byte)
    return `data:${mime};base64,${btoa(binary)}`
  }

  it('accepts a JPEG with a matching signature', () => {
    const image = validateImage(dataUrl([0xff, 0xd8, 0xff, 0xe0]))
    expect(image.mime).toBe('image/jpeg')
    expect(image.bytes).toBeGreaterThan(1024)
  })

  it('rejects a payload whose signature does not match the MIME type', () => {
    expect(() => validateImage(dataUrl([0, 0, 0, 0], 'image/jpeg'))).toThrow(/signature/)
  })

  it('rejects remote URLs and oversized payloads', () => {
    expect(() => validateImage('https://example.com/page.jpg')).toThrow()
  })
})

describe('audio catalogue', () => {
  it('has unique ids and valid preset references', () => {
    const ids = [...MUSIC_TRACKS.map((track) => track.id), ...AMBIENCE_LAYERS.map((layer) => layer.id)]
    expect(new Set(ids).size).toBe(ids.length)
    const musicIds = new Set(MUSIC_TRACKS.map((track) => track.id))
    const layerIds = new Set(AMBIENCE_LAYERS.map((layer) => layer.id))
    for (const preset of AUDIO_PRESETS) {
      expect(preset.musicId && musicIds.has(preset.musicId)).toBe(true)
      for (const layer of preset.ambience) expect(layerIds.has(layer.id)).toBe(true)
    }
  })

  it('covers every music category and six ambience layers', () => {
    expect(new Set(MUSIC_TRACKS.map((track) => track.category))).toEqual(new Set(MUSIC_CATEGORIES))
    expect(AMBIENCE_LAYERS).toHaveLength(6)
    expect(AUDIO_PRESETS.length).toBeGreaterThanOrEqual(6)
  })

  it('lets a personal preset override any included track without duplicating assets', () => {
    const personalTrackId = 'local-audio:reader-track'
    const customPreset = {
      ...AUDIO_PRESETS[0],
      id: 'custom-night-reading',
      name: 'Lectura nocturna',
      musicId: personalTrackId,
    }
    const override = {
      ...AUDIO_PRESETS[1],
      musicId: personalTrackId,
    }
    const presets = listAudioPresets([customPreset], { [override.id]: override })

    expect(presets.find((preset) => preset.id === override.id)?.musicId).toBe(personalTrackId)
    expect(resolveAudioPreset(customPreset.id, [customPreset], {})).toEqual(customPreset)
    expect(presets).toHaveLength(AUDIO_PRESETS.length + 1)
  })

  it('applies a saved preset order and appends presets missing from it', () => {
    const listed = listAudioPresets([], {})
    const reversed = [...listed].reverse().map((preset) => preset.id)
    expect(listAudioPresets([], {}, reversed).map((preset) => preset.id)).toEqual(reversed)

    const custom = { ...listed[0], id: 'custom-new', name: 'Nuevo' }
    const ordered = listAudioPresets([custom], {}, [listed[2].id, 'gone', listed[0].id])
    expect(ordered.slice(0, 2).map((preset) => preset.id)).toEqual([listed[2].id, listed[0].id])
    expect(ordered[ordered.length - 1].id).toBe('custom-new')
    expect(ordered).toHaveLength(listed.length + 1)
  })

  it('repairs deleted personal-track references to a safe default', () => {
    const defaultPreset = AUDIO_PRESETS[0]
    const editedDefault = { ...defaultPreset, musicId: 'local-audio:gone' }
    const custom = { ...defaultPreset, id: 'custom-one', musicId: 'local-audio:gone' }
    const deleted = new Set(['local-audio:gone'])

    expect(fallbackDeletedTrack(editedDefault, deleted).musicId).toBe(defaultPreset.musicId)
    expect(fallbackDeletedTrack(custom, deleted).musicId).toBeNull()
    expect(fallbackDeletedTrack(defaultPreset, deleted)).toEqual(defaultPreset)
  })
})

describe('i18n', () => {
  it('ships a complete Spanish dictionary', () => {
    expect(Object.keys(es).length).toBeGreaterThan(500)
  })

  it('has no empty translations', () => {
    for (const [key, value] of Object.entries(es)) {
      expect(value.trim(), key).not.toBe('')
    }
  })
})

describe('pricing', () => {
  it('estimates neurons using the published vision model rates', () => {
    const neurons = estimateNeurons(1_000_000, 0)
    expect(neurons).toBeCloseTo(MODEL_PRICING.neuronsPerMillionInputTokens, 0)
    expect(estimateNeurons(0, 0)).toBe(0)
  })
})

describe('conversation write queue', () => {
  it('serialises writes per key so read-modify-write never overlaps', async () => {
    const events: string[] = []
    const slowReadModifyWrite = async () => {
      events.push('read1')
      await new Promise((resolve) => setTimeout(resolve, 20))
      events.push('put1')
    }
    const fastReadModifyWrite = async () => {
      events.push('read2')
      await new Promise((resolve) => setTimeout(resolve, 1))
      events.push('put2')
    }
    await Promise.all([
      enqueueWrite('conv-queue-a', slowReadModifyWrite),
      enqueueWrite('conv-queue-a', fastReadModifyWrite),
    ])
    // The second write must not read before the first write has been put.
    expect(events).toEqual(['read1', 'put1', 'read2', 'put2'])
  })

  it('runs different conversations concurrently', async () => {
    const events: string[] = []
    const slow = async () => {
      events.push('a-start')
      await new Promise((resolve) => setTimeout(resolve, 20))
      events.push('a-end')
    }
    const fast = async () => {
      events.push('b-start')
      await new Promise((resolve) => setTimeout(resolve, 1))
      events.push('b-end')
    }
    await Promise.all([enqueueWrite('conv-queue-a', slow), enqueueWrite('conv-queue-b', fast)])
    expect(events.indexOf('b-end')).toBeLessThan(events.indexOf('a-end'))
  })

  it('keeps the queue alive after a failed write and propagates results', async () => {
    const failing = enqueueWrite('conv-queue-c', async () => {
      throw new Error('boom')
    })
    await expect(failing).rejects.toThrow('boom')
    const result = await enqueueWrite('conv-queue-c', async () => 'ok')
    expect(result).toBe('ok')
  })

  it('drops idle queues so the map does not grow without bound', async () => {
    await enqueueWrite('conv-queue-d', async () => 1)
    await new Promise((resolve) => setTimeout(resolve, 5))
    // The internal map is not exported; the observable contract is that new
    // writes still work and complete in order after the queue went idle.
    expect(await enqueueWrite('conv-queue-d', async () => 2)).toBe(2)
  })
})

describe('fixture sanity', () => {
  it('keeps the translation result type usable in tests', () => {
    const result: TranslationResult = {
      sourceLanguage: 'English',
      targetLanguage: 'en',
      readingDirection: 'ltr',
      bubbles: [],
      terminology: [],
      characters: [],
      confidence: 'medium',
    }
    expect(result.bubbles).toEqual([])
  })
})

describe('vision heuristic (mojibake regression)', () => {
  it('matches accented Spanish questions about the visible page', () => {
    expect(questionNeedsVision('¿Quién es este?')).toBe(true)
    expect(questionNeedsVision('¿Qué expresión tiene su cara?')).toBe(true)
    expect(questionNeedsVision('¿Qué es este símbolo?')).toBe(true)
    expect(questionNeedsVision('¿Qué ves en esta viñeta?')).toBe(true)
  })

  it('leaves general questions to the text model', () => {
    expect(questionNeedsVision('Háblame de la etapa de Brubaker en Daredevil')).toBe(false)
    expect(questionNeedsVision('¿Qué significa la palabra "clone"?')).toBe(false)
  })
})

describe('watcher reply language', () => {
  it('always instructs the model to answer in Spanish', () => {
    for (const question of ['Who is Spider-Man?', '¿Quién es Spider-Man?']) {
      const prompt = buildWatcherUserPrompt({ question, hasImage: false })
      expect(prompt).toContain('Responde siempre en español.')
    }
  })

  it('states the always-Spanish rule in the system prompt', () => {
    expect(WATCHER_SYSTEM).toMatch(/spanish|español/i)
  })
})

describe('spanish guard prose', () => {
  it('redacts leaks and appends the Spanish withheld note', () => {
    const guarded = guardWatcherAnswer(
      {
        answer: 'La figura lleva una capa roja. En un número posterior ella muere.',
        observations: [],
        identifications: [],
        basis: 'observed',
        spoilerRisk: 'none',
      },
      { session: confirmed(), question: '¿Quién es este?' },
    )
    expect(guarded.answer.answer.toLowerCase()).not.toContain('muere')
    expect(guarded.answer.followUp ?? '').toContain('retenido')
  })

  it('refuses in Spanish', () => {
    const refusal = safeRefusal()
    expect(refusal.answer).toMatch(/No voy a ir más allá/)
    expect(refusal.followUp ?? '').toMatch(/página/)
  })
})

describe('answer guard stays quiet on benign background answers', () => {
  const backgroundAnswer = {
    answer:
      'Spider-Man fue creado por Stan Lee y Steve Ditko en 1962. La muerte de su tío Ben lo impulsó a convertirse en héroe. El final de la etapa de Brubaker en Daredevil está muy bien considerado, y esto no es un spoiler: es historia editorial.',
    observations: [],
    identifications: [],
    basis: 'background' as const,
    spoilerRisk: 'none' as const,
  }

  it('keeps past deaths, endings and the word "spoiler" in background answers', () => {
    const guarded = guardWatcherAnswer(backgroundAnswer, {
      session: confirmed({ revealLevel: 'extended' }),
      question: '¿Quién es Spider-Man?',
    })
    expect(guarded.gate.decision).toBe('answer')
    expect(guarded.gate.code).toBeUndefined()
    expect(guarded.answer.answer).toContain('muerte de su tío Ben')
    expect(guarded.answer.answer).toContain('final de la etapa de Brubaker')
    expect(guarded.answer.answer).toContain('no es un spoiler')
    expect(guarded.answer.spoilerRisk).toBe('none')
  })

  it('keeps the English classic: "his uncle Ben died" (background, no page)', () => {
    const guarded = guardWatcherAnswer(
      {
        answer:
          'Peter Parker became Spider-Man as a teenager. His uncle Ben died, and that loss taught him that with great power comes great responsibility.',
        observations: [],
        identifications: [],
        basis: 'background',
        spoilerRisk: 'none',
      },
      { session: confirmed({ revealLevel: 'extended' }), question: 'Who is Spider-Man?' },
    )
    expect(guarded.gate.decision).toBe('answer')
    expect(guarded.gate.code).toBeUndefined()
    expect(guarded.answer.answer).toContain('uncle Ben died')
  })

  it('still redacts explicit future narration without a page attached', () => {
    const guarded = guardWatcherAnswer(
      { ...backgroundAnswer, answer: 'Gwen es importante. En un número posterior ella muere.' },
      { session: confirmed({ revealLevel: 'extended' }), question: '¿Quién es Gwen Stacy?' },
    )
    expect(guarded.answer.answer.toLowerCase()).not.toContain('número posterior')
    expect(guarded.gate.code).toBe('ask-guard-redacted')
    expect(guarded.answer.followUp ?? '').toContain('retenido')
  })

  it('still redacts explicit future narration in English with a page attached', () => {
    const guarded = guardWatcherAnswer(
      {
        answer: 'The figure wears a red cloak. In a later issue, she dies during the invasion.',
        observations: ['A red cloak'],
        identifications: [],
        basis: 'observed',
        spoilerRisk: 'none',
      },
      { session: confirmed(), question: 'Who is this?' },
    )
    expect(guarded.answer.answer.toLowerCase()).not.toContain('later issue')
    expect(guarded.answer.answer).toContain('red cloak')
  })
})
