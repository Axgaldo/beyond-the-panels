/**
 * Text questions can be answered from an existing translation without sending
 * the image again. Only questions about faces, costumes, objects, symbols or
 * composition need a fresh visual analysis.
 *
 * The app is Spanish-only, so the Spanish keywords come first and the English
 * ones stay as a fallback. This list once shipped with double-encoded UTF-8
 * (mojibake) and never matched accented words such as "quién" or "viñeta" —
 * see AGENTS.md §18.3 F. Keep the accented-question tests green when editing.
 */
export function questionNeedsVision(question: string): boolean {
  return (
    /\b(?:qui[eé]n|personaje|cara|expresi[oó]n|lleva|llevando|traje|disfraz|aspecto|objeto|s[ií]mbolo|colou?r|vi[nñ]eta|dibujos?|fondo|pose|acci[oó]n|imagen|escena|muestra|visible)\b/i.test(
      question,
    ) ||
    /\bqu[eé]\s+(?:es|hay)\s+est[oa]/i.test(question) ||
    /\b(?:who|character|face|expression|costume|wear|wearing|look|looks|object|symbol|colour|color|panel|art|draw|background|pose|action|image|picture|scene|show|shows|visible)\b/i.test(
      question,
    ) ||
    /\bwhat\s+is\s+this\b|\bwhat'?s\s+this\b/i.test(question)
  )
}
