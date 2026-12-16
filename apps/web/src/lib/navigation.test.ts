import { describe, expect, it } from 'vitest';
import { isActive, prefetchFor } from './navigation';

describe('isActive', () => {
  it('matches home exactly, including the "/index" path Vercel uses when regenerating it', () => {
    expect(isActive('/', '/')).toBe(true);
    expect(isActive('/index', '/')).toBe(true);
    expect(isActive('/templates', '/')).toBe(false);
  });

  it('prefix-matches sections', () => {
    expect(isActive('/products/classic', '/products')).toBe(true);
    expect(isActive('/products', '/products?x=1')).toBe(true);
    expect(isActive('/productsx', '/products')).toBe(false);
  });
});

describe('prefetchFor', () => {
  it('does not prefetch the editor', () => {
    expect(prefetchFor('/create')).toBe(false);
    expect(prefetchFor('/templates')).not.toBe(false);
  });
});
