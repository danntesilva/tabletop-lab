import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message || code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const newId = (prefix = '') => prefix + crypto.randomBytes(9).toString('base64url');
export const newToken = () => crypto.randomBytes(24).toString('base64url');
export const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

export function tokenMatches(token, hash) {
  if (!token || !hash || typeof token !== 'string') return false;
  const a = Buffer.from(hashToken(token), 'hex');
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// 32 symbols, no ambiguous characters (0/O, 1/I). 256 % 32 === 0, so no modulo bias.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newJoinCode(length = 6) {
  let code = '';
  for (const byte of crypto.randomBytes(length)) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  return code;
}

/** Write JSON atomically: write to a temp file, then rename over the target. */
export async function writeJsonAtomic(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  await fs.rename(tmp, file);
}

export async function readJsonFiles(dir, { recursive = false } = {}) {
  const out = [];
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (err.code === 'ENOENT') return out;
    throw err;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && recursive) out.push(...(await readJsonFiles(full, { recursive })));
    else if (entry.isFile() && entry.name.endsWith('.json')) {
      try {
        out.push({ file: full, data: JSON.parse(await fs.readFile(full, 'utf8')) });
      } catch (err) {
        out.push({ file: full, error: err });
      }
    }
  }
  return out;
}

export const nowIso = () => new Date().toISOString();
