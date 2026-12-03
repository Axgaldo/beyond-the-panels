import {
  APP_LIMITS,
  REVEAL_LEVELS,
  type EstablishedFact,
  type GlossaryEntry,
  type ReadingSession,
  type RevealLevel,
  type SpoilerGate,
  type WatcherAnswer,
  type WatcherIdentification,
} from './types'

/**
 * Spoiler policy — the non-negotiable core of The Watcher.
 *
 * These rules run on the server before and after inference. A system prompt is
 * helpful but insufficient: questions that require narrative context the user
 * has not confirmed never reach the model, and model output is sanitised before
 * it is returned to the client.
 */

const FUTURE_SPOILER_PATTERNS: RegExp[] = [
  /\bwhat\s+(?:happens|will\s+happen|happened)\s+(?:next|later|after)\b/i,
  /\bnext\s+(?:issue|chapter|volume|page|comic)\b/i,
  /\b(?:the\s+)?(?:ending|finale|final\s+issue)\b/i,
  /\b(?:does|do|will|did)\s+\w[\w' -]{0,40}\s+(?:die|survive|win|lose|return|betray|kill)\b/i,
  /\bwho\s+(?:dies|kills|wins|loses|betrays|survives)\b/i,
  /\b(?:death|dies|murder|betrayal|traitor|reveal|twist)\s+(?:of|in|is|was)\b/i,
  /\b(?:secret\s+identity|unmasked|true\s+identity|real\s+identity)\b/i,
  /\bspoiler/i,
  /\b(?:future|upcoming)\s+(?:events|issues|plot|story|arc)\b/i,
  /\bwhat\s+(?:will|could|might|would)\s+happen\b/i,
  /\bwhat(?:'s| is)\s+next\b/i,
  /\bhow\s+will\s+(?:this|that|it|they|the\s+\w+)\s+(?:affect|impact|change)\b/i,
  /\bhow\s+will\s+[^?]{0,80}\s+(?:respond|react|handle|deal)\b/i,
  /\bwhat\s+(?:do\s+you\s+think|might|could)\b[^?]{0,80}\b(?:happen|respond|react|next)\b/i,
  /\bimpact\s+the\s+(?:story|plot|narrative)\b/i,
  /\b(?:story|plot)'?s\s+progression\b/i,
  /\b(?:predict|speculate\s+about)\s+(?:the\s+)?(?:future|story|plot)\b/i,
  /\b(?:something|events?|things?)\s+(?:is|are|was|were)\s+about\s+to\s+(?:happen|unfold|occur|begin)\b/i,
  /\babout\s+to\s+(?:happen|unfold|occur|begin)\b/i,
  /\bwhat\s+is\s+about\s+to\s+happen\b/i,
  /\bqué\s+(?:está|va)\s+a\s+punto\s+de\s+pasar\b/i,
  /\bqué\s+(?:podría|puede|va\s+a)\s+pasar\b/i,
  /\bqué\s+(?:viene|vendrá)\s+(?:después|luego)\b/i,
  /\bcómo\s+(?:afectará|impactará|cambiará)\s+(?:la\s+historia|el\s+argumento)\b/i,
  /\bqué\s+(?:podría|puede)\s+significar\s+para\s+los\s+personajes\b/i,
  /\bqué\s+(?:pasa|ocurre|pasará|ocurre\s+después)\s+(?:después|luego|más\s+adelante)\b/i,
  /\b(?:siguiente|próximo)\s+(?:n[uú]mero|cap[ií]tulo|volumen|p[aá]gina|c[oó]mic)\b/i,
  /\b(?:el\s+)?(?:final|desenlace|n[uú]mero\s+final)\b/i,
  /\b(?:muere|morirá|sobrevive|gana|pierde|traiciona|mata)\b/i,
  /\bqui[eé]n\s+(?:muere|mata|gana|pierde|traiciona|sobrevive)\b/i,
  /\b(?:muerte|traici[oó]n|traidor|revelaci[oó]n|giro)\s+(?:de|en|es|fue)\b/i,
  /\b(?:identidad\s+secreta|identidad\s+real|enmascarado)\b/i,
  /\besp[oó]iler\b/i,
]

const CONTEXT_REQUIRING_PATTERNS: RegExp[] = [
  /\bwhat\s+(?:happened|led)\s+(?:before|earlier|previously)\b/i,
  /\b(?:before|earlier|previously)\s+(?:in|during)\s+(?:the|this)\s+(?:story|arc|run|series|issue)\b/i,
  /\b(?:backstory|origin\s+story|prior\s+events|previous\s+issues?)\b/i,
  /\bwhy\s+(?:did|does|is|are)\s+(?:they|he|she|this|that)\b/i,
  /\bwhat\s+(?:is|was)\s+their\s+(?:relationship|history)\b/i,
  /\bhow\s+did\s+(?:they|he|she)\s+(?:get|become|end\s+up)\b/i,
  /\bqu[eé]\s+(?:pas[oó]|ocurri[oó]|llev[oó])\s+(?:antes|anteriormente)\b/i,
  /\b(?:antes|previamente)\s+(?:en|durante)\s+(?:esta|la)\s+(?:historia|saga|serie|etapa)\b/i,
  /\b(?:trasfondo|historia\s+de\s+origen|eventos\s+previos|n[uú]meros\s+anteriores)\b/i,
  /\bpor\s+qu[eé]\s+(?:lo|la|le|les|hicieron|hizo|pas[oó])\b/i,
  /\bcu[aá]l\s+es\s+(?:su|vuestra)\s+(?:relaci[oó]n|historia)\b/i,
]

/**
 * Explicit future-pointing language for ANSWER redaction. Deliberately much
 * narrower than the question gate (§18.6 item 4): a background answer may
 * legitimately mention a past death or an ending's reputation ("la muerte de
 * su tío Ben", "the ending of the Brubaker run is acclaimed", "esto no es un
 * spoiler"), so bare plot words live only in the question-side patterns. What
 * an answer must never do is narrate what happens beyond the reader's
 * position, and these markers catch exactly that.
 */
const FUTURE_ANSWER_PATTERNS: RegExp[] = [
  // Explicit future narration (EN).
  /\bwill\s+(?:eventually|soon|later|die|be\s+killed|kill|betray|return|reveal|unmask|end|win|lose)\b/i,
  /\bin\s+(?:a|the)\s+later\s+(?:issue|story|arc|chapter)\b/i,
  /\b(?:later|eventually)\s+(?:in\s+the\s+story|on)\b/i,
  /\babout\s+to\s+(?:happen|unfold|occur|begin|emerge|be\s+revealed)\b/i,
  /\b(?:something|events?|things?)\s+(?:is|are)\s+about\s+to\s+(?:happen|unfold|occur|begin)\b/i,
  /\bdies\s+(?:in|during)\s+(?:the|a|an)?\s*(?:final|last)\s+(?:issue|chapter|arc)\b/i,
  // Explicit future narration (ES).
  /\bm[aá]s\s+(?:adelante|tarde)\s+en\s+la\s+historia\b/i,
  /\ben\s+(?:un|el|la)?\s*(?:n[uú]mero|arco|cap[ií]tulo|historia)\s+(?:posterior|siguiente|pr[oó]ximo|final)\b/i,
  /\b(?:morir|matar|traicionar|desenmascarar)[aá]n?\b/i,
  /\bser[aá]\s+revelad[oa]\b/i,
  /\b(?:villano|personaje|ella|[eé]l)\s+regresar[aá]\b/i,
]

export function sanitizeUserText(input: string, maxChars: number = APP_LIMITS.maxQuestionChars): string {
  return input
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\s{3,}/g, '  ')
    .trim()
    .slice(0, maxChars)
}

const PAGE_REFERENCE_PATTERNS: RegExp[] = [
  /\bthis\s+(?:page|panel|bubble|caption|image|photo|scene|frame)\b/i,
  /\bthe\s+(?:page|panel|image|photo)\s+(?:above|attached|here|below)\b/i,
  /\b(?:in|on)\s+this\s+(?:page|panel|image|photo)\b/i,
  /\bwhat\s+does\s+(?:it|this|that)\s+say\b/i,
  /\bwho\s+is\s+(?:this|that)\b/i,
  /\b(?:traduce|traducir|transcribe|transcribir)\b/i,
  // "este cómic / this comic" is deliberately NOT deictic here: it names the
  // linked library work (reader-confirmed), so it is a background question
  // the prompt answers from context — or asks about conversationally when no
  // comic is linked. Physical references (página/viñeta/imagen/foto) still
  // require the photograph.
  /\b(?:esta|este)\s+(?:p[aá]gina|vi[nñ]eta|imagen|foto|bocadillo|globo|escena)\b/i,
  /\b(?:la|el)\s+(?:p[aá]gina|imagen|foto|vi[nñ]eta)\s+(?:de\s+arriba|adjunta|que\s+se\s+ve)\b/i,
  /\bqu[eé]\s+dice\s+(?:aqu[ií]|esto|esta)\b/i,
  /\baqu[ií]\s+(?:dice|pone|sale|aparece)\b/i,
  /\bqui[eé]n\s+es\s+(?:este|esta|ese|esa)\b/i,
]

export function asksAboutThisPage(question: string): boolean {
  return PAGE_REFERENCE_PATTERNS.some((pattern) => pattern.test(question))
}

export function hasConfirmedProgress(session: ReadingSession): boolean {
  return Boolean(
    session.confirmed.at &&
      (session.confirmed.series ||
        session.confirmed.issue ||
        session.confirmed.page ||
        session.confirmed.throughNote),
  )
}

export function asksAboutFuture(question: string): boolean {
  return FUTURE_SPOILER_PATTERNS.some((pattern) => pattern.test(question))
}

export function requiresEstablishedContext(question: string): boolean {
  return CONTEXT_REQUIRING_PATTERNS.some((pattern) => pattern.test(question))
}

export function answerLeaksFuture(text: string): boolean {
  return FUTURE_ANSWER_PATTERNS.some((pattern) => pattern.test(text))
}

/**
 * Pre-inference gate. This is deliberately conservative: when in doubt, the
 * Watcher asks instead of assuming.
 */
export function evaluateAskGate(input: {
  question: string
  hasImage: boolean
  hasTranslation: boolean
  hasEstablishedPage?: boolean
  session: ReadingSession
}): SpoilerGate {
  const question = sanitizeUserText(input.question)

  if (!question) {
    return { decision: 'clarify', reason: 'empty-question', code: 'ask-empty', requiredAction: 'rephrase' }
  }

  if (!input.hasImage && !input.hasTranslation && !input.hasEstablishedPage && asksAboutThisPage(question)) {
    return {
      decision: 'clarify',
      reason: 'needs-image',
      code: 'ask-needs-image',
      requiredAction: 'provide-image',
    }
  }

  // Future/plot questions are refractory: no setting unlocks future events.
  // The user can still ask for terminology, context of the current page, etc.
  if (asksAboutFuture(question)) {
    return {
      decision: 'refuse',
      reason: 'future-spoiler',
      code: 'ask-future-blocked',
    }
  }

  // Narrative context that is not visible requires a confirmed reading position.
  // We never infer progress from a character or series identification.
  if (requiresEstablishedContext(question) && !hasConfirmedProgress(input.session)) {
    return {
      decision: 'clarify',
      reason: 'needs-progress-confirmation',
      code: 'ask-confirm-progress',
      requiredAction: 'confirm-progress',
    }
  }

  if (input.session.revealLevel === 'page-only' && requiresEstablishedContext(question)) {
    return {
      decision: 'clarify',
      reason: 'ambiguous-context',
      code: 'ask-page-only-context',
      requiredAction: 'rephrase',
    }
  }

  return { decision: 'answer', reason: 'ok' }
}

/**
 * Post-inference guard. Even a correct prompt can leak; we inspect structured
 * output and redact sentences that talk about events beyond the page.
 */
export function guardWatcherAnswer(
  answer: WatcherAnswer,
  context: { session: ReadingSession; question: string },
): { answer: WatcherAnswer; gate: SpoilerGate } {
  const { session, question } = context

  // Defensive: if the model ignored the pre-gate, block again.
  if (asksAboutFuture(question)) {
    return {
      answer: safeRefusal(),
      gate: { decision: 'refuse', reason: 'future-spoiler', code: 'ask-future-blocked' },
    }
  }

  const sanitized: WatcherAnswer = {
    ...answer,
    answer: sanitizeUserText(answer.answer, 2400),
    observations: answer.observations.map((o) => sanitizeUserText(o, 320)).slice(0, 8),
    identifications: answer.identifications
      .map((i) => ({
        claim: sanitizeUserText(i.claim, 200),
        confidence: i.confidence,
      }))
      .filter((i) => i.claim.length > 0)
      .slice(0, 6),
    followUp: answer.followUp ? sanitizeUserText(answer.followUp, 240) : undefined,
    suggestedQuestions: (answer.suggestedQuestions ?? [])
      .map((q) => sanitizeUserText(q, 160))
      .filter((q) => q.length > 0 && !asksAboutFuture(q))
      .slice(0, 3),
  }

  if (sanitized.followUp && asksAboutFuture(sanitized.followUp)) {
    sanitized.followUp = undefined
  }

  const combined = [sanitized.answer, ...sanitized.observations, ...sanitized.identifications.map((i) => i.claim)].join(' ')
  const leaks = answerLeaksFuture(combined)

  if (leaks) {
    sanitized.answer = redactSentences(sanitized.answer)
    sanitized.observations = sanitized.observations.filter((o) => !answerLeaksFuture(o))
    sanitized.spoilerRisk = 'high'
    sanitized.identifications = []
    if (!sanitized.answer) {
      if (sanitized.observations.length > 0) {
        sanitized.answer = `En esta página: ${sanitized.observations.slice(0, 3).join(' ')}`
      } else {
        return {
          answer: safeRefusal(),
          gate: { decision: 'refuse', reason: 'future-spoiler', code: 'ask-guard-redacted' },
        }
      }
    }
    return {
      answer: {
        ...sanitized,
        followUp:
          sanitized.followUp ??
          'He retenido parte de la respuesta: podía revelar acontecimientos más allá de las páginas que has compartido.',
      },
      gate: { decision: 'answer', reason: 'ok', code: 'ask-guard-redacted' },
    }
  }

  // `page-only` mode removes unconfirmed identifications to keep the answer
  // strictly anchored to what is observable.
  if (session.revealLevel === 'page-only') {
    sanitized.identifications = []
    if (sanitized.basis !== 'observed') {
      sanitized.basis = 'observed'
    }
  }

  // Model-declared "high" risk with an otherwise clean answer is downgraded by
  // removing identifications, not by pretending the risk does not exist.
  if (answer.spoilerRisk === 'high') {
    sanitized.identifications = []
    sanitized.spoilerRisk = 'high'
  }

  return { answer: sanitized, gate: { decision: 'answer', reason: 'ok' } }
}

function redactSentences(text: string): string {
  return text
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !answerLeaksFuture(sentence))
    .join(' ')
    .trim()
}

export function safeRefusal(): WatcherAnswer {
  return {
    answer:
      'No voy a ir más allá de las páginas que has compartido. Dime por dónde vas en la historia —número y página— y podré ayudarte con lo que ya has leído.',
    observations: [],
    identifications: [],
    basis: 'observed',
    spoilerRisk: 'none',
    followUp: 'También puedes preguntarme por lo que se ve en esta página: expresiones, diálogo, objetos o composición.',
    suggestedQuestions: [],
  }
}

/** Validate/normalise the model output before the guard runs. */
export function parseWatcherAnswer(raw: unknown): WatcherAnswer | null {
  const candidate = Array.isArray(raw) ? raw.find((item) => item && typeof item === 'object') : raw
  if (!candidate || typeof candidate !== 'object') return null
  const value = candidate as Record<string, unknown>
  const answer = typeof value.answer === 'string' ? value.answer.trim() : ''
  if (!answer) return null

  const observations = Array.isArray(value.observations)
    ? value.observations.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : []
  const identifications: WatcherIdentification[] = Array.isArray(value.identifications)
    ? value.identifications
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
        .map((item) => ({
          claim: typeof item.claim === 'string' ? item.claim.trim() : '',
          confidence: toConfidence(item.confidence),
        }))
        .filter((item) => item.claim.length > 0)
    : []

  const basis: WatcherAnswer['basis'] =
    value.basis === 'observed' ||
    value.basis === 'identified' ||
    value.basis === 'unconfirmed' ||
    value.basis === 'background'
      ? value.basis
      : 'identified'
  const spoilerRisk: WatcherAnswer['spoilerRisk'] =
    value.spoilerRisk === 'none' || value.spoilerRisk === 'possible' || value.spoilerRisk === 'high'
      ? value.spoilerRisk
      : 'possible'

  const suggestedQuestions = Array.isArray(value.suggestedQuestions)
    ? value.suggestedQuestions.filter((item): item is string => typeof item === 'string').slice(0, 3)
    : []

  return {
    answer,
    observations: observations.slice(0, 8),
    identifications: identifications.slice(0, 6),
    basis,
    spoilerRisk,
    followUp:
      typeof value.followUp === 'string' && value.followUp.trim() && !asksAboutFuture(value.followUp)
        ? value.followUp.trim()
        : undefined,
    suggestedQuestions: suggestedQuestions.filter((question) => !asksAboutFuture(question)),
  }
}

type SectionKey =
  | 'answer'
  | 'observations'
  | 'identifications'
  | 'basis'
  | 'spoilerRisk'
  | 'followUp'
  | 'suggestedQuestions'

const SECTION_KEYS: Record<string, SectionKey> = {
  answer: 'answer',
  observation: 'observations',
  observations: 'observations',
  identification: 'identifications',
  identifications: 'identifications',
  basis: 'basis',
  spoilerrisk: 'spoilerRisk',
  'spoiler risk': 'spoilerRisk',
  'spoiler-risk': 'spoilerRisk',
  followup: 'followUp',
  'follow up': 'followUp',
  'follow-up': 'followUp',
  suggestedquestion: 'suggestedQuestions',
  suggestedquestions: 'suggestedQuestions',
  'suggested questions': 'suggestedQuestions',
}

const SECTION_RE =
  /^\s*(?:\*{1,2}|#{1,4}\s*)?(answer|observations?|identifications?|basis|spoiler[\s_-]?risk|follow[\s_-]?up|suggested[\s_-]?questions?)\s*(?:\*{1,2})?\s*:?\s*(.*)$/i

function cleanMarkdownLine(line: string): string {
  return line
    .replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '')
    .replace(/\*\*|__|`/g, '')
    .replace(/^\s*#+\s*/, '')
    .trim()
}

function splitLines(value: string): string[] {
  return value
    .split(/\r?\n+/)
    .map(cleanMarkdownLine)
    .filter((line) => line.length > 0 && !/^(?:none|n\/a|ninguno|ninguna)$/i.test(line))
}

/**
 * Llama 3.2 Vision reliably ignores strict JSON schemas for longer answers and
 * returns labelled prose instead. This parser accepts that shape (and plain
 * prose as a last resort) while preserving the same structured safeguards.
 */
export function parseWatcherAnswerText(raw: string): WatcherAnswer | null {
  const text = raw.replace(/\r\n/g, '\n').trim()
  if (!text) return null

  const sections: Partial<Record<SectionKey, string[]>> = {}
  let current: SectionKey | null = null
  const preface: string[] = []

  for (const line of text.split('\n')) {
    const match = SECTION_RE.exec(line)
    if (match) {
      const label = match[1].toLowerCase().replace(/\s+/g, ' ').trim()
      const key = SECTION_KEYS[label] ?? SECTION_KEYS[label.replace(/[\s_-]+/g, '')]
      if (key) {
        current = key
        const rest = cleanMarkdownLine(match[2])
        if (!sections[key]) sections[key] = []
        if (rest) sections[key]!.push(rest)
        continue
      }
    }
    if (current) {
      if (line.trim()) sections[current]!.push(line)
    } else if (line.trim()) {
      preface.push(line)
    }
  }

  const sectionText = (key: SectionKey): string => (sections[key] ?? []).join('\n').trim()
  const sectionLines = (key: SectionKey): string[] => splitLines(sectionText(key))

  let answer = sectionText('answer')
    .replace(/^(?:the\s+answer(?:\s+to\s+the\s+reader'?s\s+question)?\s*(?:is)?\s*:\s*)/i, '')
    .split(/\n+/)
    .map(cleanMarkdownLine)
    .filter(Boolean)
    .join(' ')
    .trim()

  // Some models echo the prompt template instead of answering ("direct response,
  // 2-5 sentences..."). Treat that as missing and synthesise from observations.
  if (/^(?:direct response\b|2\s*[-–]\s*5 sentences\b|one short question\b)/i.test(answer)) {
    answer = ''
  }

  const observations = sectionLines('observations')
    .map((line) => sanitizeUserText(line, 320))
    .filter(Boolean)
    .slice(0, 8)

  const identifications: WatcherIdentification[] = sectionLines('identifications')
    .map((line) => {
      const [claimPart, confidencePart] = line.split('|').map((part) => part.trim())
      const claim = sanitizeUserText(claimPart ?? '', 220)
      const confidence = toConfidence(
        confidencePart ?? /\((high|medium|low)\)/i.exec(line)?.[1]?.toLowerCase(),
      )
      return { claim, confidence }
    })
    .filter((item) => item.claim.length > 0)
    .slice(0, 6)

  if (!answer) {
    // Llama often omits the ANSWER block. Synthesise a concise response from
    // the evidence it did provide instead of failing the whole request.
    answer = [
      ...observations,
      ...identifications.map((identification) => identification.claim),
    ]
      .join(' ')
      .trim()
  }
  if (!answer) {
    answer = preface.map(cleanMarkdownLine).filter(Boolean).join(' ').trim()
  }
  if (!answer) return null

  const firstChoice = (value: string): string => value.split('|')[0]?.trim().toLowerCase() ?? ''

  const basisRaw = firstChoice(sectionText('basis'))
  const basis: WatcherAnswer['basis'] = /unconfirm|no\s+confirm|sin\s+confirm/.test(basisRaw)
    ? 'unconfirmed'
    : /identif/.test(basisRaw)
      ? 'identified'
      : /observ/.test(basisRaw)
        ? 'observed'
        : identifications.length > 0
          ? 'identified'
          : 'observed'

  const riskRaw = firstChoice(sectionText('spoilerRisk'))
  const spoilerRisk: WatcherAnswer['spoilerRisk'] = /high|alto/.test(riskRaw)
    ? 'high'
    : /possible|posible/.test(riskRaw)
      ? 'possible'
      : /none|ninguno|ninguna|no\s+risk/.test(riskRaw)
        ? 'none'
        : 'possible'

  const followUpRaw = sectionText('followUp')
  const followUp =
    followUpRaw &&
    !/^(?:none|n\/a|ninguno|ninguna|one short question|another short question)/i.test(followUpRaw) &&
    !asksAboutFuture(followUpRaw)
      ? sanitizeUserText(followUpRaw, 240)
      : undefined

  const suggestedQuestions = sectionLines('suggestedQuestions')
    .map((question) => sanitizeUserText(question.replace(/^["“]|["”]$/g, ''), 160))
    .filter(
      (question) =>
        question.length > 0 &&
        !/^(?:one short question|another short question)/i.test(question) &&
        !asksAboutFuture(question),
    )
    .slice(0, 3)

  return {
    answer: sanitizeUserText(answer, 2400),
    observations,
    identifications,
    basis,
    spoilerRisk,
    followUp,
    suggestedQuestions,
  }
}

const MAX_GLOSSARY = APP_LIMITS.maxGlossaryEntries
const MAX_CHARACTERS = APP_LIMITS.maxCharacters
const MAX_FACTS = APP_LIMITS.maxFacts

export function normalizeTerm(term: string): string {
  return term
    .toLocaleLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function toConfidence(value: unknown): 'high' | 'medium' | 'low' {
  return value === 'high' || value === 'medium' || value === 'low' ? value : 'low'
}

function toGlossaryKind(value: unknown): GlossaryEntry['kind'] {
  return value === 'character' || value === 'place' || value === 'term' ? value : 'term'
}

/**
 * Merge terminology across consecutive pages. Existing translations win so the
 * same character keeps the same name from page to page.
 */
export function mergeGlossary(
  existing: readonly GlossaryEntry[],
  incoming: readonly GlossaryEntry[],
): GlossaryEntry[] {
  const merged = new Map<string, GlossaryEntry>()

  for (const entry of [...existing, ...incoming]) {
    const source = sanitizeUserText(entry.source, 80)
    const target = sanitizeUserText(entry.target, 80)
    if (!source || !target) continue
    const key = normalizeTerm(source)
    if (!merged.has(key)) {
      merged.set(key, { source, target, kind: entry.kind })
    }
  }

  return [...merged.values()].slice(0, MAX_GLOSSARY)
}

export function mergeCharacters(existing: readonly string[], incoming: readonly string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const name of [...existing, ...incoming]) {
    const clean = sanitizeUserText(name, 60)
    const key = normalizeTerm(clean)
    if (!clean || seen.has(key)) continue
    seen.add(key)
    result.push(clean)
  }
  return result.slice(0, MAX_CHARACTERS)
}

export function sanitizeSession(input: unknown): ReadingSession {
  const fallback: ReadingSession = {
    id: 'anonymous',
    title: 'Reading session',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    confirmed: {},
    revealLevel: 'page-only',
    charactersMet: [],
    glossary: [],
    facts: [],
    pageCount: 0,
  }
  if (!input || typeof input !== 'object') return fallback
  const value = input as Record<string, unknown>
  const confirmedRaw = (value.confirmed && typeof value.confirmed === 'object' ? value.confirmed : {}) as Record<
    string,
    unknown
  >

  const revealLevel: RevealLevel = REVEAL_LEVELS.includes(value.revealLevel as RevealLevel)
    ? (value.revealLevel as RevealLevel)
    : 'page-only'

  const glossary: GlossaryEntry[] = Array.isArray(value.glossary)
    ? value.glossary
        .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object')
        .map((entry) => ({
          source: typeof entry.source === 'string' ? sanitizeUserText(entry.source, 80) : '',
          target: typeof entry.target === 'string' ? sanitizeUserText(entry.target, 80) : '',
          kind: toGlossaryKind(entry.kind),
        }))
        .filter((entry) => entry.source && entry.target)
        .slice(0, MAX_GLOSSARY)
    : []

  const facts: EstablishedFact[] = Array.isArray(value.facts)
    ? value.facts
        .filter((fact): fact is Record<string, unknown> => Boolean(fact) && typeof fact === 'object')
        .map((fact, index) => ({
          id: typeof fact.id === 'string' ? sanitizeUserText(fact.id, 80) : `fact-${index}`,
          text: typeof fact.text === 'string' ? sanitizeUserText(fact.text, 300) : '',
          basis: fact.basis === 'identified' ? ('identified' as const) : ('observed' as const),
          confirmedByUser: fact.confirmedByUser === true,
          createdAt: typeof fact.createdAt === 'number' ? fact.createdAt : Date.now(),
        }))
        .filter((fact) => fact.text && fact.confirmedByUser)
        .slice(0, MAX_FACTS)
    : []

  return {
    id: typeof value.id === 'string' ? value.id.slice(0, 80) : fallback.id,
    title: typeof value.title === 'string' ? sanitizeUserText(value.title, 120) : fallback.title,
    createdAt: typeof value.createdAt === 'number' ? value.createdAt : fallback.createdAt,
    updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : Date.now(),
    confirmed: {
      series: typeof confirmedRaw.series === 'string' ? sanitizeUserText(confirmedRaw.series, 120) : undefined,
      issue: typeof confirmedRaw.issue === 'string' ? sanitizeUserText(confirmedRaw.issue, 60) : undefined,
      page: typeof confirmedRaw.page === 'number' && Number.isFinite(confirmedRaw.page) ? confirmedRaw.page : undefined,
      throughNote:
        typeof confirmedRaw.throughNote === 'string' ? sanitizeUserText(confirmedRaw.throughNote, 240) : undefined,
      // Timestamp is only meaningful if something was actually confirmed.
      at:
        typeof confirmedRaw.at === 'number' &&
        (confirmedRaw.series || confirmedRaw.issue || confirmedRaw.page || confirmedRaw.throughNote)
          ? confirmedRaw.at
          : undefined,
    },
    revealLevel,
    charactersMet: Array.isArray(value.charactersMet)
      ? mergeCharacters([], value.charactersMet.filter((item): item is string => typeof item === 'string'))
      : [],
    glossary,
    facts,
    pageCount: typeof value.pageCount === 'number' && value.pageCount >= 0 ? Math.min(value.pageCount, 9999) : 0,
  }
}

/**
 * Compact, bounded context sent to the model. We never send full session
 * history, previous images or raw translation dumps.
 */
export function buildCompactContextLines(session: ReadingSession): string[] {
  const lines: string[] = []
  lines.push(`Reveal mode: ${session.revealLevel}.`)
  if (hasConfirmedProgress(session)) {
    const bits = [session.confirmed.series, session.confirmed.issue && `#${session.confirmed.issue}`, session.confirmed.page && `page ${session.confirmed.page}`]
      .filter(Boolean)
      .join(', ')
    lines.push(`User-confirmed reading position: ${bits || session.confirmed.throughNote || 'confirmed'}.`)
    if (session.confirmed.throughNote) lines.push(`User note: ${session.confirmed.throughNote}`)
  } else {
    lines.push('Reading position: NOT CONFIRMED. Do not assume any issue, series, chronology or progress.')
  }
  if (session.charactersMet.length) {
    lines.push(`Characters already seen in submitted pages: ${session.charactersMet.join(', ')}.`)
  }
  if (session.glossary.length) {
    lines.push(
      `Agreed terminology: ${session.glossary
        .slice(0, 40)
        .map((entry) => `${entry.source} => ${entry.target}`)
        .join('; ')}.`,
    )
  }
  if (session.facts.length) {
    lines.push(
      `Facts established from submitted pages (basis): ${session.facts
        .slice(0, 16)
        .map((fact) => `${fact.text} [${fact.basis}]`)
        .join(' | ')}`,
    )
  }
  return lines
}
