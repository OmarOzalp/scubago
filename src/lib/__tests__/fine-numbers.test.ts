import { describe, expect, it } from '@jest/globals';
import { fine, fineBytes, fineUp, putBytes, putFine, putWhole, takeBytes, takeFine, takeWhole } from '../fine-numbers';

describe('fine numbers', () => {
  const some = Array.from({ length: 300 }, (_, i) => fine(20 * Math.sin(i * 1.7) + (i % 7) * .013));

  it('are within a thirty-two-thousandth of what they were, and a floor never lower', () => {
    for (let i = 0; i < 500; i++) {
      const v = 12.3 * Math.sin(i * 7.1);
      expect(Math.abs(fine(v) - v)).toBeLessThanOrEqual(1 / 32768);
      expect(fineUp(v)).toBeGreaterThanOrEqual(v);
      expect(fine(fine(v))).toBe(fine(v));
      expect(Object.is(fine(v), -0)).toBe(false);
    }
    expect(Object.is(fine(-1e-9), 0)).toBe(true);
    expect(Object.is(fineUp(-1e-9), 0)).toBe(true);
  });

  it('come back exactly as they were put away, whatever they are read into', () => {
    for (const width of [1, 2, 3]) {
      const bytes = putFine(some, width);
      expect(bytes.length).toBe(fineBytes(some.length));
      expect(takeFine(bytes, new Array<number>(some.length), width)).toEqual(some);
      expect(Array.from(takeFine(bytes, new Float64Array(some.length), width))).toEqual(some);
      expect(Array.from(takeFine(bytes, new Float32Array(some.length), width))).toEqual(some);
    }
    expect(takeFine(putFine([-400, 100, 0, fine(-.00004)]), [])).toEqual([-400, 100, 0, fine(-.00004)]);
  });

  it('that are not fine, or too far apart, are not put away', () => {
    expect(() => putFine([.1])).toThrow('Not a fine number');
    expect(() => putFine([0, 1000])).toThrow('Not a fine number');
  });

  it('whole numbers and texels come back too', () => {
    const whole = [0, 65535, 0, 1, 40000, 39999, 7, 7], texels = Uint8Array.from({ length: 64 }, (_, i) => (i * 83) & 255);
    expect(takeWhole(putWhole(whole), [])).toEqual(whole);
    expect(takeBytes(putBytes(texels, 4), 4)).toEqual(texels);
  });
});
