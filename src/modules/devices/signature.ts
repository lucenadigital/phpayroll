// The device signs each sync batch; the server checks it with the public key saved at pairing
const ALG = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGN = { name: 'ECDSA', hash: 'SHA-256' };
type Block = { id: string; recordId: string; operation: string; chainHash: string };
const bytes = (blocks: Block[]) =>
  new TextEncoder().encode(blocks.map((b) => [b.id, b.recordId, b.operation, b.chainHash].join('|')).join('\n'));

export async function createSigningKeys() {
  const keys = await crypto.subtle.generateKey(ALG, false, ['sign', 'verify']);
  return { privateKey: keys.privateKey, publicKey: await crypto.subtle.exportKey('jwk', keys.publicKey) };
}

export async function signBatch(key: CryptoKey, blocks: Block[]) {
  return Array.from(new Uint8Array(await crypto.subtle.sign(SIGN, key, bytes(blocks))));
}

export async function verifyBatch(jwk: JsonWebKey, signature: number[], blocks: Block[]) {
  const key = await crypto.subtle.importKey('jwk', jwk, ALG, false, ['verify']);
  return crypto.subtle.verify(SIGN, key, new Uint8Array(signature), bytes(blocks));
}
