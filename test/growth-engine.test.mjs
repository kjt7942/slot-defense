import { test } from 'node:test';
import { strictEqual, deepStrictEqual, throws } from 'node:assert';
import { absorb, evolve, fuse, fusionKinds } from '../web/engine/growth.mjs';

test('흡수, 전직, 각성 후 별 경험치를 원본처럼 적용한다', () => {
  const target = { cls: 'sw', lv: 4, tr: [] };
  absorb({ cls: 'bw', lv: 3, tr: [] }, target);
  strictEqual(target.lv, 5);
  throws(() => evolve(target, 'c'));
  evolve(target, 'a');
  absorb({ cls: 'sp', lv: 3, tr: [] }, target);
  strictEqual(target.lv, 8);
  absorb({ cls: 'bw', lv: 3, tr: [] }, target);
  strictEqual(target.star, 2);
});

test('각기 다른 각성 병사 세 명으로 유효한 프리즘을 합성한다', () => {
  const units = ['sw', 'bw', 'st'].map(cls => ({ cls, lv: 8, evo: 'a', tr: [], x: 1, y: 1 }));
  deepStrictEqual(fusionKinds(units.map(u => u.cls)), ['ranger', 'archmage']);
  const result = fuse(units, 'ranger', 99);
  strictEqual(result.lv, 5);
  strictEqual(result.kind, 'ranger');
  throws(() => fuse(units, 'knight', 99));
});
