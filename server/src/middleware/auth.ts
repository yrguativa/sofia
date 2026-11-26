import type { Request, Response, NextFunction } from 'express'
import { verifyToken, type TokenPayload } from '../lib/auth.js'

export type AuthedRequest = Request & { auth?: TokenPayload }

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) {
    res.status(401).json({ error: 'No autorizado' })
    return
  }
  const payload = verifyToken(token)
  if (!payload) {
    res.status(401).json({ error: 'Token inválido o expirado' })
    return
  }
  req.auth = payload
  next()
}

export function userId(req: AuthedRequest) {
  return req.auth!.sub
}
