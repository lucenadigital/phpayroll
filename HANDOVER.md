# PHPayroll handover (as of 28 December 2026)

Put this file in the project root. In a new chat, attach it with a fresh zip of `src` and `package.json` (never `.env*`).

## Stack
Next.js 16.5.3, React 19.3.1, Drizzle ORM, Neon PostgreSQL, Zod 4, Tailwind 4, Dexie, decimal.js

## Rules for this project
- Theme tokens only (surface, card, ink, ink-muted, line, accent...)
- Neon HTTP driver: no `db.transaction` in server code
- Keep the demo in its own files, make components reusable, use the existing popup (`Dialog`)
- Discuss before big changes

## Business rules
- Guards: 7AM-7PM or 7PM-7AM, 12 hours = 8 regular + 4 OT (auto-approved), no unpaid break, grace 0
- Stores and offices: 8AM-5PM, 1 hour unpaid break, grace 10
- Arriving up to 1 hour early is not paid. Over 12 hours waits for admin review
- Store lateness: record first, admin decides; auto-deduct optional later; warnings later

## Built
- `/clock` (guard or kiosk screen by business type), `/pair`, `/devices` (pairing codes, PINs), device sync
- `/demo` 7-day trial with sample data, clear samples, register from trial, 30-minute reminder
- Forgot password, email verification (Resend), Turnstile, 5 trials per network
- Login and demo design, About, Privacy, Terms, 404, page titles, share image, Settings sidebar

## Confirmed working by me
Guard clock-in, pairing, kiosk time-in, trial creation, Turnstile with test keys

## Not yet confirmed
Device sync to DTR, clear sample data, register from trial, password reset, newest design changes

## Current step: deploy to Netlify (free) - account created
1. Back up (Git commit, private repository)
2. Fix visitor IP in `src/modules/security/bot-check.ts`: use `x-nf-client-connection-ip`, stop trusting `cf-connecting-ip` (NOT DONE)
3. Environment variables in Netlify: database URL (same names as `.env.local`), `APP_URL`, real Turnstile keys, later `RESEND_API_KEY` and `MAIL_FROM`. Never `ALLOW_EMAIL_LOG` or test keys
4. Add the subdomain CNAME in Cloudflare DNS
5. Update the Privacy Policy: it names Cloudflare as host

## Still to do
- Decide the address: `app.` or `payroll.ilovelucena.com` (before real devices pair)
- Real contact email in `src/lib/site.ts`; own favicon; Terms consent at registration
- Delete `src/app/sandbox` if still there
- Offline loading (PWA) and "Add to home screen"
- Store lateness; save GPS and selfies; store rejected punches and alert admin; patrol checkpoints
- Faster trial seeding (needed for Cloudflare free/paid efficiency)
- Lawyer review of legal pages; accountant check of payslips; pilot; database restore test

## Known limits
- A time-in shows in DTR with 0 hours until time-out: approve only after
- Rejecting overtime removes all of it, including the normal 4 guard hours
- Paired phones keep data under one web address: changing it means syncing, then pairing again