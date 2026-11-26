import { Router } from 'express'
import { z } from 'zod'
import { isValidObjectId } from 'mongoose'
import {
  User, MfaFactor, ResetToken,
} from '../models.js'
import { hashPassword, verifyPassword, signToken, generateTotpSecret, totpUri, verifyTotp, sha256 } from '../lib/auth.js'
import { sendMail } from '../lib/email.js'
import { requireAuth, type AuthedRequest } from '../middleware/auth.js'
import QRCode from 'qrcode'

const router = Router()

function toUser(u: any) {
  return { id: u.id, email: u.email, nombre: u.nombre, moneda: u.moneda, dia_pago: Number(u.dia_pago), onboarding_visto: u.onboarding_visto }
}

router.post('/signup', async (req, res) => {
  const schema = z.object({ email: z.string().email(), password: z.string().min(12), nombre: z.string().optional() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' })
  const { email, password, nombre } = parsed.data
  const existing = await User.findOne({ email })
  if (existing) return res.status(409).json({ error: 'El correo ya está registrado.' })
  const password_hash = await hashPassword(password)
  const user = await User.create({ email, password_hash, nombre: nombre ?? null, email_verified: true })
  const token = signToken({ sub: String(user._id), email: user.email, aal: 'aal1' })
  res.json({ token, user: toUser(user), status: 'mfa_enroll' })
})

router.post('/signin', async (req, res) => {
  const schema = z.object({ email: z.string().email(), password: z.string() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const { email, password } = parsed.data
  const user = await User.findOne({ email })
  if (!user) return res.status(401).json({ error: 'Correo o contraseña incorrectos.' })
  const ok = await verifyPassword(password, user.password_hash)
  if (!ok) return res.status(401).json({ error: 'Correo o contraseña incorrectos.' })
  const token = signToken({ sub: String(user._id), email: user.email, aal: 'aal1' })
  const verified = await MfaFactor.countDocuments({ user_id: String(user._id), status: 'verified' })
  const status = verified === 0 ? 'mfa_enroll' : 'mfa_verify'
  res.json({ token, user: toUser(user), status })
})

router.get('/session', requireAuth, async (req: AuthedRequest, res) => {
  if (!isValidObjectId(req.auth!.sub)) return res.status(401).json({ error: 'Sesión no válida' })
  const user = await User.findById(req.auth!.sub)
  if (!user) return res.status(401).json({ error: 'Sesión no válida' })
  const verified = await MfaFactor.countDocuments({ user_id: String(user._id), status: 'verified' })
  let status: string
  if (verified === 0) status = 'mfa_enroll'
  else status = req.auth!.aal === 'aal2' ? 'ready' : 'mfa_verify'
  res.json({ user: toUser(user), status, aal: req.auth!.aal })
})

router.get('/mfa/factors', requireAuth, async (req: AuthedRequest, res) => {
  const factors = await MfaFactor.find({ user_id: req.auth!.sub })
  const totp = factors.map((f: any) => ({ id: String(f._id), factor_type: 'totp', status: f.status }))
  res.json({ all: totp, totp })
})

router.post('/mfa/enroll', requireAuth, async (req: AuthedRequest, res) => {
  await MfaFactor.deleteMany({ user_id: req.auth!.sub, status: 'unverified' })
  const user = await User.findById(req.auth!.sub)
  const secret = generateTotpSecret()
  const factor = await MfaFactor.create({ user_id: req.auth!.sub, secret, friendly_name: 'Finanzas (KeePass)', status: 'unverified' })
  const uri = totpUri(secret, user!.email)
  const qr = await QRCode.toDataURL(uri)
  res.json({ factorId: String(factor._id), qr, secret, uri })
})

router.post('/mfa/verify', requireAuth, async (req: AuthedRequest, res) => {
  const schema = z.object({ factorId: z.string().optional(), code: z.string().min(6).max(8) })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const { factorId, code } = parsed.data
  let factor: any
  if (factorId) factor = await MfaFactor.findOne({ _id: factorId, user_id: req.auth!.sub })
  else {
    factor = await MfaFactor.findOne({ user_id: req.auth!.sub, status: 'unverified' }).sort({ creado_en: -1 })
    if (!factor) factor = await MfaFactor.findOne({ user_id: req.auth!.sub, status: 'verified' }).sort({ creado_en: -1 })
  }
  if (!factor) return res.status(400).json({ error: 'No hay factor MFA' })
  const ok = verifyTotp(code, factor.secret)
  if (!ok) return res.status(400).json({ error: 'Código incorrecto.' })
  if (factor.status === 'unverified') {
    factor.status = 'verified'
    await factor.save()
  }
  const user = await User.findById(req.auth!.sub)
  const token = signToken({ sub: String(user!._id), email: user!.email, aal: 'aal2' })
  res.json({ token })
})

router.post('/mfa/unenroll', requireAuth, async (req: AuthedRequest, res) => {
  const schema = z.object({ factorId: z.string() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  await MfaFactor.deleteOne({ _id: parsed.data.factorId, user_id: req.auth!.sub })
  res.json({ ok: true })
})

router.post('/password/reset-request', async (req, res) => {
  const schema = z.object({ email: z.string().email() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const user = await User.findOne({ email: parsed.data.email })
  if (user) {
    const raw = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)
    const hash = sha256(raw)
    await ResetToken.create({ user_id: String(user._id), token_hash: hash, expires_at: new Date(Date.now() + 3600000), used: false })
    const link = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${raw}`
    await sendMail(user.email, 'Restablecer contraseña', `<p>Haz clic para restablecer: <a href="${link}">${link}</a></p>`)
  }
  res.json({ ok: true })
})

router.post('/password/reset', async (req, res) => {
  const schema = z.object({ token: z.string(), password: z.string().min(12) })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const hash = sha256(parsed.data.token)
  const row = await ResetToken.findOne({ token_hash: hash, used: false, expires_at: { $gt: new Date() } })
  if (!row) return res.status(400).json({ error: 'Token inválido o expirado' })
  const password_hash = await hashPassword(parsed.data.password)
  await User.findByIdAndUpdate(row.user_id, { password_hash })
  row.used = true
  await row.save()
  res.json({ ok: true })
})

router.post('/password/change', requireAuth, async (req: AuthedRequest, res) => {
  if (req.auth!.aal !== 'aal2') return res.status(401).json({ error: 'Debes completar la verificación en dos pasos.' })
  const schema = z.object({ password: z.string().min(12), code: z.string().min(6).max(8) })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'La contraseña debe tener al menos 12 caracteres y el código TOTP es obligatorio.' })
  const factor = await MfaFactor.findOne({ user_id: req.auth!.sub, status: 'verified' })
  if (!factor || !verifyTotp(parsed.data.code, factor.secret)) {
    return res.status(400).json({ error: 'Código TOTP incorrecto.' })
  }
  const password_hash = await hashPassword(parsed.data.password)
  await User.findByIdAndUpdate(req.auth!.sub, { password_hash })
  res.json({ ok: true })
})

router.delete('/account', requireAuth, async (req: AuthedRequest, res) => {
  const uid = req.auth!.sub
  await User.deleteOne({ _id: uid })
  res.json({ ok: true })
})

router.post('/signout', requireAuth, async (_req, res) => {
  res.json({ ok: true })
})

export default router
