import crypto from 'node:crypto'

const SCRYPT_KEYLEN = 64
const SCRYPT_COST = 16384

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto
    .scryptSync(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_COST })
    .toString('hex')
  return `scrypt:${SCRYPT_COST}:${salt}:${derived}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':')
  if (parts.length !== 4 || parts[0] !== 'scrypt') {
    return false
  }
  const cost = Number(parts[1])
  const salt = parts[2]
  const expectedHex = parts[3]
  if (!Number.isFinite(cost) || !salt || !expectedHex) {
    return false
  }
  try {
    const actual = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, {
      N: cost,
    })
    const expected = Buffer.from(expectedHex, 'hex')
    if (actual.length !== expected.length) return false
    return crypto.timingSafeEqual(actual, expected)
  } catch {
    return false
  }
}
