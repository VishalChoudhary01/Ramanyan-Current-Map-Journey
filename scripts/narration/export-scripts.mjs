import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { locations } from '../../src/data/locations.js';
import { buildNarrationScript } from '../../src/data/narration.js';
import { hindiLocations } from '../../src/i18n/hindiContent.js';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outputPath = resolve(projectRoot, 'scripts/narration/output/narration-scripts.json');

const scripts = Object.fromEntries(locations.map((location) => {
  const hindiLocation = {
    ...location,
    ...(hindiLocations[location.id] || {}),
  };

  return [String(location.id), {
    en: buildNarrationScript(location),
    hi: buildNarrationScript(hindiLocation),
  }];
}));

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, JSON.stringify({
  version: 1,
  generatedAt: new Date().toISOString(),
  scripts,
}, null, 2), 'utf8');

console.log(`Exported ${locations.length * 2} complete narration scripts to ${outputPath}`);
