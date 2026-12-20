import { describe, it, expect, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { verifyCronSecret } from '@/lib/cron';

describe('Cron Secret Verification', () => {
  const originalSecret = process.env.CRON_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = originalSecret;
    }
  });

  it('rejects when CRON_SECRET is unset', () => {
    delete process.env.CRON_SECRET;
    const req = new NextRequest('http://localhost:3000/api/cron/receipt-emails', {
      headers: { authorization: 'Bearer test-secret' },
    });
    expect(verifyCronSecret(req)).toBe(false);
  });

  it('rejects missing or mismatched bearer tokens', () => {
    process.env.CRON_SECRET = 'super-secret-cron-value';
    const noAuth = new NextRequest('http://localhost:3000/api/cron/receipt-emails');
    const badAuth = new NextRequest('http://localhost:3000/api/cron/receipt-emails', {
      headers: { authorization: 'Bearer wrong-token' },
    });
    expect(verifyCronSecret(noAuth)).toBe(false);
    expect(verifyCronSecret(badAuth)).toBe(false);
  });

  it('accepts exact matching bearer token', () => {
    process.env.CRON_SECRET = 'super-secret-cron-value';
    const req = new NextRequest('http://localhost:3000/api/cron/receipt-emails', {
      headers: { authorization: 'Bearer super-secret-cron-value' },
    });
    expect(verifyCronSecret(req)).toBe(true);
  });
});
