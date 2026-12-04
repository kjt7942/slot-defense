import { LINES } from './data.mjs';

export const WILD = 6;

// 원본과 같이 와일드만으로 이뤄진 줄은 당첨되지 않는다.
export function evaluateGrid(grid) {
  if (!Array.isArray(grid) || grid.length !== 9 || grid.some(v => !Number.isInteger(v) || v < 0 || v > WILD)) throw new RangeError('grid');
  const lines = [];
  for (let li = 0; li < LINES.length; li++) {
    const symbols = LINES[li].map(i => grid[i]).filter(v => v !== WILD);
    if (symbols.length && symbols.every(v => v === symbols[0])) lines.push({ li, cls: symbols[0] });
  }
  const symbols = grid.filter(v => v !== WILD);
  return { lines, jack: symbols.length >= 5 && symbols.every(v => v === symbols[0]) ? symbols[0] : -1 };
}

export function nudge(grid, col, dir) {
  evaluateGrid(grid);
  if (!Number.isInteger(col) || col < 0 || col > 2 || ![-1, 1].includes(dir)) throw new RangeError('nudge');
  const result = grid.slice(), values = [grid[col], grid[col + 3], grid[col + 6]];
  for (let i = 0; i < 3; i++) result[col + i * 3] = values[(i - dir + 3) % 3];
  return result;
}

export function blast(grid, index, replacement) {
  evaluateGrid(grid);
  if (!Number.isInteger(index) || index < 0 || index >= 9) throw new RangeError('index');
  if (grid[index] === WILD) throw new Error('cannot blast wild');
  if (!Number.isInteger(replacement) || replacement < 0 || replacement > WILD) throw new RangeError('symbol');
  const result = grid.slice();
  for (let i = index; i >= 3; i -= 3) result[i] = result[i - 3];
  result[index % 3] = replacement;
  return result;
}
