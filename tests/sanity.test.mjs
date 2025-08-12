import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import assert from 'assert';
import { buildDeck, isMatch } from '../lib/game.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const vocabPath = path.join(__dirname, '../public/vocab.json');
const vocab = JSON.parse(fs.readFileSync(vocabPath, 'utf-8'));

assert(Array.isArray(vocab));
assert(vocab.length >= 40);
assert(vocab.every(v => typeof v.fr === 'string' && typeof v.sw === 'string'));

let deck20 = buildDeck(vocab, 20, 'fr->sw');
assert.strictEqual(deck20.length, 40);

let deck40 = buildDeck(vocab, 40, 'fr->sw');
assert.strictEqual(deck40.length, 80);

function validateDeck(deck) {
  const byPair = new Map();
  for (const c of deck) {
    if (!byPair.has(c.pairId)) byPair.set(c.pairId, []);
    byPair.get(c.pairId).push(c);
  }
  for (const [pid, cards] of byPair) {
    assert.strictEqual(cards.length, 2);
    assert(cards[0].lang !== cards[1].lang);
  }
}
validateDeck(deck20);
validateDeck(deck40);

const a = { pairId: 1, lang: 'fr' };
const b = { pairId: 1, lang: 'sw' };
const c = { pairId: 2, lang: 'fr' };
assert(isMatch(a,b));
assert(!isMatch(a,c));
assert(!isMatch(a,{pairId:1, lang:'fr'}));
console.log('OK');
