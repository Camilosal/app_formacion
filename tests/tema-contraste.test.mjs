import test from 'node:test';
import assert from 'node:assert/strict';
import { readableForeground, accessibleBrandTokens } from '../src/lib/tema-contraste.mjs';

test('dark brand backgrounds receive white text and light backgrounds receive dark text', () => {
  assert.equal(readableForeground('#14532d'), '#ffffff');
  assert.equal(readableForeground('#fef08a'), '#17211b');
});

test('brand themes expose accessible derived variables without losing brand identity', () => {
  assert.deepEqual(accessibleBrandTokens({ primary: '#14532d', accent: '#d97706', surface: '#f8fafc', badgeText: '#14532d' }), {
    '--brand-on-primary': '#ffffff',
    '--brand-soft': 'color-mix(in srgb, #14532d 10%, white)',
    '--brand-border': 'color-mix(in srgb, #14532d 28%, white)',
    '--focus-ring': '#0b6bcb',
  });
});
