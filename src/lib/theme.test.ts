import { describe, expect, it } from 'vitest';
import { resolveTheme } from './theme';

describe('resolveTheme', () => {
  it('usa a escolha fixa', () => {
    expect(resolveTheme('claro', true)).toBe('light');
    expect(resolveTheme('escuro', false)).toBe('dark');
  });
  it('auto segue o aparelho', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
  });
});
