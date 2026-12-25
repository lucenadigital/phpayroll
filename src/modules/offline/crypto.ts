// src/modules/offline/crypto.ts
'use client';

const CRYPTO_DB_NAME = 'phpayroll_keystore';
const CRYPTO_STORE = 'keys';
const HMAC_KEY_ID = 'device_hmac_v1';

function openKeyStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(CRYPTO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(CRYPTO_STORE)) {
        req.result.createObjectStore(CRYPTO_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function bufferToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Retrieves or generates a non-extractable HMAC-SHA256 CryptoKey.
 * Even XSS cannot export raw key bytes via crypto.subtle.exportKey().
 */
export async function getDeviceHmacKey(): Promise<CryptoKey> {
  const db = await openKeyStore();

  const existing = await new Promise<CryptoKey | undefined>((resolve, reject) => {
    const tx = db.transaction(CRYPTO_STORE, 'readonly');
    const getReq = tx.objectStore(CRYPTO_STORE).get(HMAC_KEY_ID);
    getReq.onsuccess = () => resolve(getReq.result as CryptoKey | undefined);
    getReq.onerror = () => reject(getReq.error);
  });

  if (existing) return existing;

  const newKey = await window.crypto.subtle.generateKey(
    { name: 'HMAC', hash: { name: 'SHA-256' } },
    false, // NON-EXTRACTABLE
    ['sign', 'verify']
  );

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(CRYPTO_STORE, 'readwrite');
    const putReq = tx.objectStore(CRYPTO_STORE).put(newKey, HMAC_KEY_ID);
    putReq.onsuccess = () => resolve();
    putReq.onerror = () => reject(putReq.error);
  });

  return newKey;
}

export async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await window.crypto.subtle.digest('SHA-256', encoded);
  return bufferToHex(digest);
}

export interface SignedChainPayload {
  sequence: number;
  prevHash: string;
  payloadHash: string;
  chainHash: string;
  hmacSignature: string;
}

/**
 * Creates a tamper-evident hash-chain link + device HMAC signature.
 */
export async function signChainRecord(
  sequence: number,
  prevHash: string,
  canonicalPayload: Record<string, unknown>
): Promise<SignedChainPayload> {
  const sortedKeys = Object.keys(canonicalPayload).sort();
  const normalizedJson = JSON.stringify(canonicalPayload, sortedKeys);
  const payloadHash = await sha256Hex(normalizedJson);
  const chainHash = await sha256Hex(`${sequence}:${prevHash}:${payloadHash}`);

  const key = await getDeviceHmacKey();
  const sigBuf = await window.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(chainHash)
  );

  return {
    sequence,
    prevHash,
    payloadHash,
    chainHash,
    hmacSignature: bufferToHex(sigBuf),
  };
}

/**
 * Verifies an entire local hash-chain on the client before sync or audit.
 */
export async function verifyLocalChain(
  records: Array<{
    id: string;
    sequence: number;
    prevHash: string;
    payloadHash: string;
    chainHash: string;
    hmacSignature: string;
    payload: Record<string, unknown>;
  }>
): Promise<{ valid: boolean; brokenIds: string[] }> {
  const sorted = [...records].sort((a, b) => a.sequence - b.sequence);
  const key = await getDeviceHmacKey();
  const brokenIds: string[] = [];
  let expectedPrevHash = 'GENESIS';

  for (const rec of sorted) {
    const sortedKeys = Object.keys(rec.payload).sort();
    const recomputedPayloadHash = await sha256Hex(
      JSON.stringify(rec.payload, sortedKeys)
    );
    const recomputedChainHash = await sha256Hex(
      `${rec.sequence}:${expectedPrevHash}:${recomputedPayloadHash}`
    );

    const sigBytes = new Uint8Array(
      rec.hmacSignature.match(/.{1,2}/g)?.map((byte) => parseInt(byte, 16)) ?? []
    );
    const sigValid = await window.crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      new TextEncoder().encode(recomputedChainHash)
    );

    if (
      rec.prevHash !== expectedPrevHash ||
      rec.payloadHash !== recomputedPayloadHash ||
      rec.chainHash !== recomputedChainHash ||
      !sigValid
    ) {
      brokenIds.push(rec.id);
    }

    expectedPrevHash = rec.chainHash;
  }

  return { valid: brokenIds.length === 0, brokenIds };
}
