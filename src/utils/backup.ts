import { db, type EaziBillDatabase } from '../db/database';

export interface EaziBillBackupData {
  version: number;
  exportedAt: string;
  products: unknown[];
  bills: unknown[];
  stockMovements: unknown[];
  customers: unknown[];
  khataTransactions: unknown[];
  settings: unknown[];
}

export async function exportPlainBackup(database: EaziBillDatabase = db): Promise<string> {
  const data: EaziBillBackupData = {
    version: 1,
    exportedAt: new Date().toISOString(),
    products: await database.products.toArray(),
    bills: await database.bills.toArray(),
    stockMovements: await database.stockMovements.toArray(),
    customers: await database.customers.toArray(),
    khataTransactions: await database.khataTransactions.toArray(),
    settings: await database.settings.toArray(),
  };
  return JSON.stringify(data, null, 2);
}

async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function encryptBackup(
  plainJson: string,
  passphrase: string
): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const encoded = new TextEncoder().encode(plainJson);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    encoded
  );
  return JSON.stringify({
    eazibillEncrypted: true,
    v: 1,
    salt: toBase64(salt),
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(ciphertext)),
  });
}

export async function decryptBackup(
  encryptedJson: string,
  passphrase: string
): Promise<string> {
  const parsed = JSON.parse(encryptedJson) as {
    eazibillEncrypted?: boolean;
    salt: string;
    iv: string;
    data: string;
  };
  if (!parsed.eazibillEncrypted) {
    return encryptedJson;
  }
  const salt = fromBase64(parsed.salt);
  const iv = fromBase64(parsed.iv);
  const data = fromBase64(parsed.data);
  const key = await deriveKey(passphrase, salt);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    data.buffer as ArrayBuffer
  );
  return new TextDecoder().decode(decrypted);
}

export async function restoreFromBackupJson(
  rawJson: string,
  database: EaziBillDatabase = db
): Promise<void> {
  const parsed = JSON.parse(rawJson) as EaziBillBackupData;
  if (!parsed || typeof parsed.version !== 'number') {
    throw new Error('Invalid EaziBill backup file');
  }
  await database.transaction(
    'rw',
    [
      database.products,
      database.bills,
      database.stockMovements,
      database.customers,
      database.khataTransactions,
      database.settings,
    ],
    async () => {
      await database.products.clear();
      await database.bills.clear();
      await database.stockMovements.clear();
      await database.customers.clear();
      await database.khataTransactions.clear();
      await database.settings.clear();

      if (parsed.products?.length) await database.products.bulkPut(parsed.products as never[]);
      if (parsed.bills?.length) await database.bills.bulkPut(parsed.bills as never[]);
      if (parsed.stockMovements?.length)
        await database.stockMovements.bulkPut(parsed.stockMovements as never[]);
      if (parsed.customers?.length) await database.customers.bulkPut(parsed.customers as never[]);
      if (parsed.khataTransactions?.length)
        await database.khataTransactions.bulkPut(parsed.khataTransactions as never[]);
      if (parsed.settings?.length) await database.settings.bulkPut(parsed.settings as never[]);
    }
  );
}
