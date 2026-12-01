/**
 * Builds one complete, self-contained voice script for a story location.
 * Keep the script tied to the localized story data so narration and captions
 * cannot drift apart when the English or Hindi story is edited.
 */
export function buildNarrationScript(location) {
  if (!location) return '';

  const paragraphs = [
    location.name ? `${location.name}.` : '',
    location.desc?.trim(),
    ...(Array.isArray(location.events) ? location.events : []),
  ]
    .map((value) => String(value || '').trim())
    .filter(Boolean);

  // Avoid repeating an event when the exact sentence is already part of the
  // location description. Similar-but-not-identical story details are kept.
  const seen = new Set();
  return paragraphs
    .filter((paragraph) => {
      const key = paragraph.replace(/[\\s\\p{P}]+/gu, '').toLocaleLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .join('\\n\\n');
}
