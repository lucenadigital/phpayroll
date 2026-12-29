// Server only. Turnstile stays off until both keys are set.
import crypto from 'node:crypto';
import { headers } from 'next/headers';

async function visitorIp() {
  const h = await headers();
  // Set by Netlify. Other IP headers can be sent by the visitor, so they are not trusted.
  return h.get('x-nf-client-connection-ip') ?? 'unknown';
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
  const body = new URLSearchParams({ secret, response: token });
  const ip = await visitorIp();
  if (ip !== 'unknown') body.set('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body,
  });
  return res.ok && ((await res.json()) as { success: boolean }).success;
}

export const BOT_MESSAGE = 'Please wait for the security check to finish, then try again.';