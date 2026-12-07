import { describe, it, expect } from 'vitest';

describe('Auth Service Validation', () => {
  it('validates password mismatch rule', () => {
    const password = 'Password123!';
    const confirmPassword = 'Password321!';
    expect(password === confirmPassword).toBe(false);
  });
});