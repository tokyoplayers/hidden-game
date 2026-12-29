import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';

describe('rng', () => {
  it('同じシードなら同じ並びになる', () => {
    const a = createRng('antique_shop#42');
    const b = createRng('antique_shop#42');
    const seqA = Array.from({ length: 50 }, () => a.next());
    const seqB = Array.from({ length: 50 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('違うシードなら違う並びになる', () => {
    const a = createRng(1).next();
    const b = createRng(2).next();
    expect(a).not.toBe(b);
  });

  it('値は0以上1未満', () => {
    const r = createRng('x');
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
