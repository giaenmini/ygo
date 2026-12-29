export function nextRandom(rngState: number): { value: number; nextState: number } {
  const state = (rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState: state };
}

export function shuffle<T>(items: T[], rngState: number): { result: T[]; nextState: number } {
  const copy = [...items];
  let state = rngState;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const draw = nextRandom(state);
    state = draw.nextState;
    const j = Math.floor(draw.value * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return { result: copy, nextState: state };
}