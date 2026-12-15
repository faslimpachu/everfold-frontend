import { describe, expect, it } from 'vitest';
import { precheck } from '@/features/calendar-editor/hooks/use-uploads';
import { ApiError } from './api';
import { formatINR, hexToChannels } from './utils';

describe('utils', () => {
  it('formats rupees in Indian grouping', () => {
    expect(formatINR('149999')).toBe('₹1,49,999');
    expect(formatINR(null)).toBe('-');
  });

  it('converts brand colours to CSS channel triplets', () => {
    expect(hexToChannels('#C0643C')).toBe('192 100 60');
    expect(hexToChannels('red')).toBeNull();
  });

  it('parses API error envelopes', () => {
    const err = new ApiError(400, { error: { code: 'invalid_design', message: 'Design document is invalid', details: ['pages/1: bad'] } });
    expect(err.code).toBe('invalid_design');
    expect(err.details).toEqual(['pages/1: bad']);
  });

  it('pre-checks uploads (server re-validates)', () => {
    expect(precheck(new File(['x'], 'a.gif', { type: 'image/gif' }))).toMatch(/JPG/);
    expect(precheck(new File(['x'], 'a.jpg', { type: 'image/jpeg' }))).toBeNull();
  });
});
