// Two islands share a level. A null threshold requires full mastery (count and types).
const levels = [
  { orderSize: 3, sortGrass: false, hideAfter: null, options: 3, fruitOptions: 4, speed: 1 },
  { orderSize: 4, sortGrass: false, hideAfter: 3, options: 3, fruitOptions: 4, speed: 1 },
  { orderSize: 4, sortGrass: true, hideAfter: 2, options: 4, fruitOptions: 5, speed: 1.1 },
  { orderSize: 4, sortGrass: true, hideAfter: 1, options: 4, fruitOptions: 5, speed: 1.2 },
].map(Object.freeze);

export function masteryCountOf(subjectId, islandNo) {
  return subjectId === 'hangul' && (islandNo === 6 || islandNo === 8) ? 4 : 5;
}

export function levelOf(islandNo) {
  return levels[Math.floor((Math.max(1, Math.min(8, islandNo)) - 1) / 2)];
}

export function hidesModel(level, count, mastered) {
  return level.hideAfter === null ? mastered : count >= level.hideAfter;
}

// One added choice must not consume a draw from the next question's seeded sequence.
// Split the first uniform draw into the new choice's slot and the legacy shuffle's first draw.
export function shuffleChoices(choices, rng, oldSize, shuffle) {
  if (choices.length <= oldSize) return shuffle(choices, rng);
  const draw = rng() * choices.length;
  const slot = Math.floor(draw);
  let first = true;
  const rest = shuffle(choices.slice(0, -1), () => {
    if (!first) return rng();
    first = false;
    return draw - slot;
  });
  rest.splice(slot, 0, choices.at(-1));
  return rest;
}
