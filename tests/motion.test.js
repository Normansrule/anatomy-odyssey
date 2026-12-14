import { describe, expect, it } from 'vitest';
import { countTarget, formatLike, playPlateHead } from '../src/ui/motion.js';

describe('presentation motion', () => {
  it('counts only plain figures, and writes each step as the final figure is written', () => {
    expect(countTarget('37')).toBe(37);
    expect(countTarget('100,000')).toBe(100000);
    expect(countTarget('5.5')).toBe(5.5);
    expect(countTarget('1.5–3')).toBeNull();
    expect(countTarget('')).toBeNull();
    expect(formatLike(12345.6, '100,000')).toBe('12,346');
    expect(formatLike(2.04, '5.5')).toBe('2.0');
    expect(formatLike(1234, '5000')).toBe('1234');
  });

  it('leaves the heading alone without full motion', () => {
    expect(playPlateHead(null)).toBe(false);
  });
});
