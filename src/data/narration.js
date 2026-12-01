const WORD_PATTERN = /[\p{L}\p{N}]+/gu;

function tokenize(value) {
  return new Set((String(value || '').toLocaleLowerCase().match(WORD_PATTERN) || []));
}

/**
 * Builds one complete, self-contained voice script for a story location.
 * The localized description introduces the place; every authored story event
 * follows in its original order. Only exact repeated sentences are removed.
 */
export function buildNarrationScript(location) {
  if (!location) return '';

  const title = String(location.name || '').trim();
  const description = String(location.desc || '').trim();
  const events = Array.isArray(location.events) ? location.events : [];
  // Every authored event is part of the story. Similarity-based filtering
  // used to drop events that shared words with the introduction, which
  // caused the generated recording to stop after the opening summary.
  const uniqueEvents = events
    .map((event) => String(event || '').trim())
    .filter(Boolean);

  const parts = [];
  if (title) parts.push(title.endsWith('.') ? title : title + '.');
  if (description) parts.push(description);

  for (const event of uniqueEvents) {
    const normalized = event.replace(/[\s\p{P}]+/gu, '').toLocaleLowerCase();
    if (normalized && !parts.some((part) => (
      part.replace(/[\s\p{P}]+/gu, '').toLocaleLowerCase() === normalized
    ))) {
      parts.push(event);
    }
  }

  return parts.join('\n\n');
}
