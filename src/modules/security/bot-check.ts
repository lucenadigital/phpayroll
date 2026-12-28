// Server only. Turnstile stays off until both keys are set.
import crypto from 'node:crypto';
import { headers } from 'next/headers';

async function visitorIp() {
  const h = await headers();
  // cf-connecting-ip is set by Cloudflare and cannot be faked there
  return h.get('cf-connecting-ip') ?? h.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
}

/** A one-way code for the visitor, so raw IP addresses are never stored. */
export async function visitorHash() {
  return crypto.createHash('sha256').update(`phpayroll-trial:${await visitorIp()}`).digest('hex');
}

export async function isHuman(formData: FormData) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return true;
  const token = String(formData.get('cf-turnstile-response') ?? '');
  if (!token) return false;
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token, remoteip: await visitorIp() }),
  });
  return res.ok && ((await res.json()) as { success: boolean }).success;
}

export const BOT_MESSAGE = 'Please wait for the security check to finish, then try again.';
