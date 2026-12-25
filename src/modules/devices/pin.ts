// Same PIN hashing on server and device (Web Crypto works in both)
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

async function derive(pin: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100_000 }, key, 256);
  return hex(new Uint8Array(bits));
}

export async function hashPin(pin: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return `${salt}:${await derive(pin, salt)}`;
}

/** Real employees use pinHash; only demo samples carry a plain pin. No PIN means no access. */
export async function checkPin(pin: string, emp: { pin?: string | null; pinHash?: string | null }) {
  if (emp.pinHash) {
    const [salt, hash] = emp.pinHash.split(':');
    return (await derive(pin, salt)) === hash;
  }
  return Boolean(emp.pin) && pin === emp.pin;
}
