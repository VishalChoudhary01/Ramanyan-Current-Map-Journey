const WORD_PATTERN = /[\\p{L}\\p{N}]+/gu;

function tokenize(value) {
  return new Set((String(value || '').toLocaleLowerCase().match(WORD_PATTERN) || []));
}

function repeatsDescription(event, description) {
  const eventWords = tokenize(event);
  const descriptionWords = tokenize(description);
  if (!eventWords.size || !descriptionWords.size) return false;

  let shared = 0;
  for (const word of eventWords) {
    if (descriptionWords.has(word)) shared += 1;
  }

  // Drop an event only when most of its meaningful words already appear in
  // the description. This keeps unique moments without reading the same fact twice.
  return shared / Math.min(eventWords.size, descriptionWords.size) >= 0.72;
}

/**
 * Builds one complete, self-contained voice script for a story location.
 * The localized description carries the main narration; unique story moments
 * add the remaining detail without reading duplicate facts as a list.
 */
export function buildNarrationScript(location) {
  if (!location) return '';

  const title = String(location.name || '').trim();
  const description = String(location.desc || '').trim();
  const events = Array.isArray(location.events) ? location.events : [];
  const uniqueEvents = events
    .map((event) => String(event || '').trim())
    .filter(Boolean)
    .filter((event) => !repeatsDescription(event, description));

  const parts = [];
  if (title) parts.push(title.endsWith('.') ? title : `${title}.`);
  if (description) parts.push(description);

  for (const event of uniqueEvents) {
    const previous = parts.at(-1) || '';
    const normalized = event.replace(/[\\s\\p{P}]+/gu, '').toLocaleLowerCase();
    const previousNormalized = previous.replace(/[\\s\\p{P}]+/gu, '').toLocaleLowerCase();
    if (normalized && normalized !== previousNormalized) parts.push(event);
  }

  return parts.join('\\n\\n');
}
