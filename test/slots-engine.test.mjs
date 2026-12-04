import { test } from 'node:test';
import { deepStrictEqual, strictEqual, throws } from 'node:assert';
import { evaluateGrid, nudge } from '../web/engine/slots.mjs';

test('8개 당첨 줄과 잭팟, 와일드를 원본 방식으로 판정한다', () => {
  const win = evaluateGrid([1,1,1,1,1,1,1,1,1]);
  strictEqual(win.lines.length, 8);
  strictEqual(win.jack, 1);
  deepStrictEqual(evaluateGrid(Array(9).fill(6)), { lines: [], jack: -1 });
  strictEqual(evaluateGrid([0,6,0,1,2,3,4,5,1]).lines[0].cls, 0);
});

test('넛지는 입력을 바꾸지 않고 해당 열을 순환한다', () => {
  const grid = [0,1,2,3,4,5,6,0,1];
  deepStrictEqual(nudge(grid, 1, 1), [0,0,2,3,1,5,6,4,1]);
  deepStrictEqual(grid, [0,1,2,3,4,5,6,0,1]);
  throws(() => nudge(grid, 3, 1), RangeError);
});
