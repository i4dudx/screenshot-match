import { describe, expect, it } from 'vitest';
import { assetUrl } from '@/lib/asset-url';
import logo from '@/assets/aerofood-logo.png.asset.json';
import symbol from '@/assets/aerofood-symbol.png.asset.json';

describe('External deployment asset addresses', () => {
  it('keeps brand assets on their working host instead of the Vercel host', () => {
    for (const asset of [logo, symbol]) {
      const url = new URL(assetUrl(asset), 'https://screenshot-match-navy.vercel.app');
      expect(url.origin).toBe('https://id-preview--8a73a19d-60d5-4baa-b74a-1ab69edc0390.lovable.app');
      expect(url.pathname).toBe(asset.url);
    }
  });

  it('preserves an already absolute asset address', () => {
    expect(assetUrl({ url: 'https://example.org/logo.png' })).toBe('https://example.org/logo.png');
  });
});