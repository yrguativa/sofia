import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { authenticator } from 'otplib'

export type TokenPayload = {
  sub: string
  email: string
  aal: 'aal1' | 'aal2'
}

const secret = process.env.JWT_SECRET || 'dev-secret-change-me'
const expiresIn = process.env.JWT_EXPIRES_IN || '7d'

export function hashPassword(password: string) {
  return bcrypt.hash(password, 12)
}

export function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash)
}

export function signToken(payload: TokenPayload) {
  return jwt.sign(payload, secret, { expiresIn } as any)
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, secret) as TokenPayload
  } catch {
    return null
  }
}

export function generateTotpSecret() {
  return authenticator.generateSecret()
}

export function totpUri(secret: string, email: string) {
  return authenticator.keyuri(email, 'Finanzas', secret)
}

export function verifyTotp(token: string, secret: string) {
  try {
    return authenticator.verify({ token, secret })
  } catch {
    return false
  }
}

export function sha256(input: string) {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const crypto = require('crypto')
  return crypto.createHash('sha256').update(input).digest('hex')
}
