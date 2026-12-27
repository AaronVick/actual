export type BackupManifest = {
  createdAt: string;
  entity: string;
  encrypted: boolean;
  bytes: number;
};

export function backupName(entity: string, createdAt: string): string {
  return `${entity}-${createdAt.replaceAll(':', '').slice(0, 15)}.hhbak`;
}

export async function sealBackup(
  payload: string,
  password: string,
): Promise<{ salt: string; iv: string; ciphertext: string }> {
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const saltBytes = new Uint8Array(salt);
  const ivBytes = new Uint8Array(iv);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: 120000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes },
    key,
    encoder.encode(payload),
  );
  return {
    salt: toBase64(saltBytes),
    iv: toBase64(ivBytes),
    ciphertext: toBase64(new Uint8Array(ciphertext)),
  };
}

export async function openBackup(
  sealed: { salt: string; iv: string; ciphertext: string },
  password: string,
): Promise<string> {
  const encoder = new TextEncoder();
  const salt = fromBase64(sealed.salt);
  const iv = fromBase64(sealed.iv);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 120000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    fromBase64(sealed.ciphertext),
  );
  return new TextDecoder().decode(plain);
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}
