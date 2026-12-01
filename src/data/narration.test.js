import assert from 'node:assert/strict';
import test from 'node:test';
import { buildNarrationScript } from './narration.js';

test('returns an empty script for an absent location', () => {
  assert.equal(buildNarrationScript(null), '');
});

test('builds a complete script with a title and description', () => {
  const script = buildNarrationScript({
    name: 'Ayodhya',
    desc: 'Ayodhya is the kingdom where the story begins.',
    events: [],
  });

  assert.equal(
    script,
    'Ayodhya.\n\nAyodhya is the kingdom where the story begins.',
  );
});

test('removes event sentences already covered by the description', () => {
  const script = buildNarrationScript({
    name: 'Ayodhya',
    desc: 'Ayodhya is the kingdom where the story begins.',
    events: [
      'Ayodhya is the kingdom where the story begins.',
      'The journey begins here.',
    ],
  });

  assert.equal(script.includes('Ayodhya is the kingdom where the story begins.'), true);
  assert.equal(script.includes('The journey begins here.'), true);
  assert.equal(script.split('Ayodhya is the kingdom where the story begins.').length - 1, 1);
});

test('keeps Hindi text and removes a repeated Hindi event', () => {
  const script = buildNarrationScript({
    name: 'अयोध्या',
    desc: 'अयोध्या में श्रीराम का जन्म हुआ।',
    events: [
      'अयोध्या में श्रीराम का जन्म हुआ।',
      'यहीं से कथा की शुरुआत होती है।',
    ],
  });

  assert.equal(script.includes('अयोध्या।'), true);
  assert.equal(script.includes('यहीं से कथा की शुरुआत होती है।'), true);
  assert.equal(script.split('अयोध्या में श्रीराम का जन्म हुआ।').length - 1, 1);
});


test('keeps events even when their wording overlaps the introduction', () => {
  const script = buildNarrationScript({
    name: 'Ayodhya',
    desc: 'Ayodhya is the ancient kingdom of King Dasharatha.',
    events: [
      'The kingdom of King Dasharatha is where Shri Ram grows up.',
      'Shri Ram is born in Ayodhya.',
      'Shri Ram is born in Ayodhya.',
    ],
  });

  assert.equal(script.includes('The kingdom of King Dasharatha is where Shri Ram grows up.'), true);
  assert.equal(script.includes('Shri Ram is born in Ayodhya.'), true);
  assert.equal(script.split('Shri Ram is born in Ayodhya.').length - 1, 1);
});
