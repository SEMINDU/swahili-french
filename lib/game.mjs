export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * vocab: [{ fr, sw }]
 * pairs: number of pairs to use
 * Returns: array of cards with {id, pairId, lang:'fr'|'sw', term, revealed:false, matched:false}
 */
export function buildDeck(vocab, pairs) {
  const selected = vocab.slice(0, pairs);
  const deck = [];
  let id = 0;
  selected.forEach((item, idx) => {
    const pairId = idx + 1;
    deck.push({ id: id++, pairId, lang: 'fr', term: item.fr, revealed: false, matched: false });
    deck.push({ id: id++, pairId, lang: 'sw', term: item.sw, revealed: false, matched: false });
  });
  return shuffle(deck);
}
