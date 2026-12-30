import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/* This repo is public. A migration carried the database's private key in it
   from September to December 2026 and nothing noticed, so every deploy now
   looks. The publishable key and the old anon key are meant to be public. */
const JWT = /eyJ[\w-]{10,}\.(eyJ[\w-]{10,})\.[\w-]{20,}/g;
const SECRET = /\bsb_secret_[\w-]{16,}/;
const BINARY = /\.(?:png|jpe?g|webp|avif|gif|ico|mp4|webm|mp3|woff2?|ttf|otf|pdf|docx|xlsx|pptx|zip)$/i;

const holdsPrivateKey = (text: string): boolean =>
  SECRET.test(text) ||
  [...text.matchAll(JWT)].some(([, body]) =>
    Buffer.from(body, 'base64url').toString('utf8').includes('"service_role"'));

const token = (role: string) =>
  `${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ iss: 'supabase', role })).toString('base64url')}.${'x'.repeat(43)}`;

describe('private database keys stay out of the public code', () => {
  it('knows a private key from a public one', () => {
    expect(holdsPrivateKey(`Bearer ${token('service_role')}`)).toBe(true);
    expect(holdsPrivateKey(`k = 'sb_secret_${'x'.repeat(24)}'`)).toBe(true);
    expect(holdsPrivateKey(token('anon'))).toBe(false);
    expect(holdsPrivateKey('sb_publishable_xxxxxxxxxxxxxxxxxxxxxxxx')).toBe(false);
  });

  it('finds none in any file', () => {
    const files = execFileSync('git', ['ls-files', '-z'], { maxBuffer: 64 * 1024 * 1024 })
      .toString('utf8').split('\0').filter((f) => f && !BINARY.test(f));
    expect(files.length).toBeGreaterThan(100);
    // Names only: a failing test must not print the key it found.
    expect(files.filter((f) => { try { return holdsPrivateKey(readFileSync(f, 'utf8')); } catch { return false; } })).toEqual([]);
  });
});
