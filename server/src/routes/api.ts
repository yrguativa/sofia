import { Router } from 'express'
import { z } from 'zod'
import {
  User, Account, Category, Transaction, PlanItem, BudgetEntry,
  SalarioHistorial, IngresoAdicional, Bolsillo, Shortcut, Debt, Goal,
} from '../models.js'
import { requireAuth, type AuthedRequest, userId } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

const uid = (req: AuthedRequest) => userId(req)

function dstr(v: any): string | null {
  if (v === null || v === undefined) return null
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  const str = String(v)
  return str.length >= 10 ? str.slice(0, 10) : str
}

function clean(d: any) {
  if (!d) return d
  const { _id, __v, ...rest } = d
  return { id: String(_id), ...rest }
}

// ---------- Profile ----------
router.get('/profile', async (req: AuthedRequest, res) => {
  const u = await User.findById(uid(req)).lean()
  if (!u) return res.status(404).json({ error: 'No encontrado' })
  res.json({ id: String(u._id), nombre: u.nombre, moneda: u.moneda, dia_pago: Number(u.dia_pago), onboarding_visto: u.onboarding_visto })
})

router.patch('/profile', async (req: AuthedRequest, res) => {
  const schema = z.object({ nombre: z.string().optional(), moneda: z.string().optional(), dia_pago: z.number().optional(), onboarding_visto: z.boolean().optional() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const p = parsed.data
  const update: any = {}
  if (p.nombre !== undefined) update.nombre = p.nombre
  if (p.moneda !== undefined) update.moneda = p.moneda
  if (p.dia_pago !== undefined) update.dia_pago = p.dia_pago
  if (p.onboarding_visto !== undefined) update.onboarding_visto = p.onboarding_visto
  const u = await User.findByIdAndUpdate(uid(req), update, { new: true }).lean()
  res.json({ id: String(u!._id), nombre: u!.nombre, moneda: u!.moneda, dia_pago: Number(u!.dia_pago), onboarding_visto: u!.onboarding_visto })
})

// ---------- Accounts ----------
router.get('/accounts', async (req: AuthedRequest, res) => {
  const rows = await Account.find({ user_id: uid(req) }).sort({ creado_en: 1 }).lean()
  res.json(rows.map((r: any) => ({ ...clean(r), saldo_inicial: Number(r.saldo_inicial) })))
})

router.post('/accounts', async (req: AuthedRequest, res) => {
  const schema = z.object({ nombre: z.string(), tipo: z.string(), saldo_inicial: z.number().optional() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const { nombre, tipo, saldo_inicial } = parsed.data
  const row = await Account.create({ user_id: uid(req), nombre, tipo, saldo_inicial: saldo_inicial ?? 0 })
  res.json({ ...clean(row.toObject()), saldo_inicial: Number(row.saldo_inicial) })
})

router.patch('/accounts/:id', async (req: AuthedRequest, res) => {
  const schema = z.object({ nombre: z.string().optional(), tipo: z.string().optional(), saldo_inicial: z.number().optional() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const p = parsed.data
  const update: any = {}
  if (p.nombre !== undefined) update.nombre = p.nombre
  if (p.tipo !== undefined) update.tipo = p.tipo
  if (p.saldo_inicial !== undefined) update.saldo_inicial = p.saldo_inicial
  await Account.updateOne({ _id: req.params.id, user_id: uid(req) }, update)
  res.json({ ok: true })
})

router.delete('/accounts/:id', async (req: AuthedRequest, res) => {
  await Account.deleteOne({ _id: req.params.id, user_id: uid(req) })
  res.json({ ok: true })
})

// ---------- Categories ----------
router.get('/categories', async (req: AuthedRequest, res) => {
  const rows = await Category.find({ $or: [{ user_id: null }, { user_id: uid(req) }] }).sort({ user_id: 1, nombre: 1 }).lean()
  // system first
  rows.sort((a: any, b: any) => {
    if (a.user_id === null && b.user_id !== null) return -1
    if (a.user_id !== null && b.user_id === null) return 1
    return String(a.nombre).localeCompare(String(b.nombre))
  })
  res.json(rows.map((r: any) => clean(r)))
})

router.post('/categories', async (req: AuthedRequest, res) => {
  const schema = z.object({ nombre: z.string(), tipo: z.string(), icono: z.string().nullable().optional() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const { nombre, tipo, icono } = parsed.data
  const row = await Category.create({ user_id: uid(req), nombre, tipo, icono: icono ?? null })
  res.json(clean(row.toObject()))
})

router.delete('/categories/:id', async (req: AuthedRequest, res) => {
  await Category.deleteOne({ _id: req.params.id, user_id: uid(req) })
  res.json({ ok: true })
})

// ---------- Transactions ----------
router.get('/transactions', async (req: AuthedRequest, res) => {
  const from = req.query.from as string | undefined
  const to = req.query.to as string | undefined
  const filter: any = { user_id: uid(req) }
  if (from) filter.fecha = { ...filter.fecha, $gte: new Date(from) }
  if (to) filter.fecha = { ...filter.fecha, $lt: new Date(to) }
  const rows = await Transaction.find(filter).sort({ fecha: -1, creado_en: -1 }).lean()
  res.json(rows.map((r: any) => ({ ...clean(r), fecha: dstr(r.fecha), monto: Number(r.monto) })))
})

router.post('/transactions', async (req: AuthedRequest, res) => {
  const schema = z.object({
    account_id: z.string(),
    cuenta_destino_id: z.string().nullable().optional(),
    category_id: z.string().nullable().optional(),
    bolsillo_id: z.string().nullable().optional(),
    monto: z.number(),
    tipo: z.string(),
    fecha: z.string().optional(),
    nota: z.string().nullable().optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const p = parsed.data
  const isTransfer = p.tipo === 'transferencia'
  const payload: any = {
    user_id: uid(req),
    account_id: p.account_id,
    cuenta_destino_id: isTransfer ? (p.cuenta_destino_id ?? null) : null,
    category_id: isTransfer ? null : (p.category_id ?? null),
    bolsillo_id: p.bolsillo_id ?? null,
    monto: p.monto,
    tipo: p.tipo,
    fecha: p.fecha ? new Date(p.fecha) : new Date(),
    nota: p.nota ?? null,
  }
  const row = await Transaction.create(payload)
  const obj = row.toObject()
  res.json({ ...clean(obj), fecha: dstr(obj.fecha), monto: Number(obj.monto) })
})

router.patch('/transactions/:id', async (req: AuthedRequest, res) => {
  const schema = z.object({
    account_id: z.string().optional(),
    cuenta_destino_id: z.string().nullable().optional(),
    category_id: z.string().nullable().optional(),
    bolsillo_id: z.string().nullable().optional(),
    monto: z.number().optional(),
    tipo: z.string().optional(),
    fecha: z.string().optional(),
    nota: z.string().nullable().optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const p = parsed.data
  const update: any = {}
  if (p.account_id !== undefined) update.account_id = p.account_id
  if (p.cuenta_destino_id !== undefined) update.cuenta_destino_id = p.cuenta_destino_id
  if (p.category_id !== undefined) update.category_id = p.category_id
  if (p.bolsillo_id !== undefined) update.bolsillo_id = p.bolsillo_id
  if (p.monto !== undefined) update.monto = p.monto
  if (p.tipo !== undefined) update.tipo = p.tipo
  if (p.fecha !== undefined) update.fecha = new Date(p.fecha)
  if (p.nota !== undefined) update.nota = p.nota
  await Transaction.updateOne({ _id: req.params.id, user_id: uid(req) }, update)
  res.json({ ok: true })
})

router.delete('/transactions/:id', async (req: AuthedRequest, res) => {
  await Transaction.deleteOne({ _id: req.params.id, user_id: uid(req) })
  res.json({ ok: true })
})

// ---------- Plan items ----------
router.get('/plan-items', async (req: AuthedRequest, res) => {
  const rows = await PlanItem.find({ user_id: uid(req) }).sort({ orden: 1, nombre: 1 }).lean()
  res.json(rows.map((r: any) => ({ ...clean(r), valor: Number(r.valor) })))
})

router.post('/plan-items', async (req: AuthedRequest, res) => {
  const schema = z.object({
    nombre: z.string(), grupo: z.string(), categoria_id: z.string().nullable().optional(),
    tipo_monto: z.string(), valor: z.number(), activo: z.boolean().optional(), orden: z.number().optional(),
    debt_id: z.string().nullable().optional(), goal_id: z.string().nullable().optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const p = parsed.data
  const row = await PlanItem.create({
    user_id: uid(req), nombre: p.nombre, grupo: p.grupo, categoria_id: p.categoria_id ?? null,
    tipo_monto: p.tipo_monto, valor: p.valor, activo: p.activo ?? true, orden: p.orden ?? 0,
    debt_id: p.debt_id ?? null, goal_id: p.goal_id ?? null,
  })
  res.json({ ...clean(row.toObject()), valor: Number(row.valor) })
})

router.patch('/plan-items/:id', async (req: AuthedRequest, res) => {
  const schema = z.object({
    nombre: z.string().optional(), grupo: z.string().optional(), categoria_id: z.string().nullable().optional(),
    tipo_monto: z.string().optional(), valor: z.number().optional(), activo: z.boolean().optional(), orden: z.number().optional(),
    debt_id: z.string().nullable().optional(), goal_id: z.string().nullable().optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const p = parsed.data
  const update: any = {}
  if (p.nombre !== undefined) update.nombre = p.nombre
  if (p.grupo !== undefined) update.grupo = p.grupo
  if (p.categoria_id !== undefined) update.categoria_id = p.categoria_id
  if (p.tipo_monto !== undefined) update.tipo_monto = p.tipo_monto
  if (p.valor !== undefined) update.valor = p.valor
  if (p.activo !== undefined) update.activo = p.activo
  if (p.orden !== undefined) update.orden = p.orden
  if (p.debt_id !== undefined) update.debt_id = p.debt_id
  if (p.goal_id !== undefined) update.goal_id = p.goal_id
  await PlanItem.updateOne({ _id: req.params.id, user_id: uid(req) }, update)
  res.json({ ok: true })
})

router.delete('/plan-items/:id', async (req: AuthedRequest, res) => {
  await PlanItem.deleteOne({ _id: req.params.id, user_id: uid(req) })
  res.json({ ok: true })
})

router.patch('/plan-items/:id/orden', async (req: AuthedRequest, res) => {
  const schema = z.object({ orden: z.number() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  await PlanItem.updateOne({ _id: req.params.id, user_id: uid(req) }, { orden: parsed.data.orden })
  res.json({ ok: true })
})

// ---------- Salario historial ----------
router.get('/salario-historial', async (req: AuthedRequest, res) => {
  const rows = await SalarioHistorial.find({ user_id: uid(req) }).sort({ desde: -1 }).lean()
  res.json(rows.map((r: any) => ({ ...clean(r), desde: dstr(r.desde), monto: Number(r.monto) })))
})

router.post('/salario-historial', async (req: AuthedRequest, res) => {
  const schema = z.object({ desde: z.string(), monto: z.number() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const desdeDate = new Date(`${parsed.data.desde}-01`)
  await SalarioHistorial.deleteMany({ user_id: uid(req), desde: desdeDate })
  const row = await SalarioHistorial.create({ user_id: uid(req), desde: desdeDate, monto: parsed.data.monto })
  // recalc percentage entries for months >= desde
  const entries = await BudgetEntry.find({ user_id: uid(req), mes: { $gte: desdeDate }, tipo_monto: 'porcentaje', transaction_id: null })
  for (const e of entries) {
    const sal = await SalarioHistorial.findOne({ user_id: uid(req), desde: { $lte: e.mes } }).sort({ desde: -1, creado_en: -1 })
    if (sal) {
      e.monto = Math.round((Number(sal.monto) * Number(e.valor) / 100) * 100) / 100
      await e.save()
    }
  }
  res.json({ ...clean(row.toObject()), desde: dstr(row.desde), monto: Number(row.monto) })
})

router.delete('/salario-historial/:id', async (req: AuthedRequest, res) => {
  await SalarioHistorial.deleteOne({ _id: req.params.id, user_id: uid(req) })
  res.json({ ok: true })
})

router.get('/salario', async (req: AuthedRequest, res) => {
  const mes = req.query.mes as string
  if (!mes) return res.status(400).json({ error: 'mes requerido' })
  const row = await SalarioHistorial.findOne({ user_id: uid(req), desde: { $lte: new Date(`${mes}-01`) } }).sort({ desde: -1, creado_en: -1 }).lean()
  res.json(row ? Number(row.monto) : null)
})

router.post('/salario', async (req: AuthedRequest, res) => {
  const schema = z.object({ mes: z.string(), salario: z.number() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const desdeDate = new Date(`${parsed.data.mes}-01`)
  await SalarioHistorial.deleteMany({ user_id: uid(req), desde: desdeDate })
  await SalarioHistorial.create({ user_id: uid(req), desde: desdeDate, monto: parsed.data.salario })
  res.json({ ok: true })
})

// ---------- Budget entries ----------
router.get('/budget-entries', async (req: AuthedRequest, res) => {
  const mes = req.query.mes as string
  if (!mes) return res.status(400).json({ error: 'mes requerido' })
  const mesDate = new Date(`${mes}-01`)
  const entries = await BudgetEntry.find({ user_id: uid(req), mes: mesDate }).sort({ nombre: 1 }).lean()
  // join account_id from transaction
  const txIds = entries.map((e: any) => e.transaction_id).filter(Boolean)
  const txs = txIds.length ? await Transaction.find({ _id: { $in: txIds } }).lean() : []
  const txMap = new Map(txs.map((t: any) => [String(t._id), t]))
  res.json(entries.map((r: any) => ({
    id: String(r._id),
    mes: dstr(r.mes),
    plan_item_id: r.plan_item_id,
    nombre: r.nombre,
    grupo: r.grupo,
    categoria_id: r.categoria_id,
    tipo_monto: r.tipo_monto,
    valor: Number(r.valor),
    monto: Number(r.monto),
    transaction_id: r.transaction_id,
    cuenta_id: r.transaction_id ? (txMap.get(String(r.transaction_id))?.account_id ?? null) : null,
    metodo_pago: r.metodo_pago,
    debt_id: r.debt_id,
    goal_id: r.goal_id,
  })))
})

router.post('/budget-entries', async (req: AuthedRequest, res) => {
  const schema = z.object({
    mes: z.string(),
    nombre: z.string(),
    grupo: z.string(),
    categoria_id: z.string().nullable().optional(),
    tipo_monto: z.string(),
    valor: z.number(),
    monto: z.number(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const p = parsed.data
  await BudgetEntry.create({
    user_id: uid(req), mes: new Date(`${p.mes}-01`), plan_item_id: null,
    nombre: p.nombre.trim(), grupo: p.grupo, categoria_id: p.categoria_id ?? null,
    tipo_monto: p.tipo_monto, valor: p.valor, monto: p.monto,
  })
  res.json({ ok: true })
})

router.patch('/budget-entries/:id', async (req: AuthedRequest, res) => {
  const schema = z.object({ tipo_monto: z.string().optional(), valor: z.number().optional(), monto: z.number().optional() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const p = parsed.data
  const entry: any = await BudgetEntry.findOne({ _id: req.params.id, user_id: uid(req) })
  if (!entry) return res.status(404).json({ error: 'Elemento de presupuesto no encontrado' })
  const oldMonto = Number(entry.monto)
  if (p.tipo_monto !== undefined) entry.tipo_monto = p.tipo_monto
  if (p.valor !== undefined) entry.valor = p.valor
  if (p.monto !== undefined) entry.monto = p.monto
  await entry.save()
  // Mantener sincronizado el movimiento cuando el ítem ya fue pagado.
  if (entry.transaction_id && Number(entry.monto) !== oldMonto) {
    await Transaction.updateOne(
      { _id: entry.transaction_id, user_id: uid(req) },
      { monto: Number(entry.monto) },
    )
  }
  res.json({ ok: true })
})

router.delete('/budget-entries/:id', async (req: AuthedRequest, res) => {
  const entry = await BudgetEntry.findOne({ _id: req.params.id, user_id: uid(req) }).lean()
  if (entry?.transaction_id) await Transaction.deleteOne({ _id: entry.transaction_id, user_id: uid(req) })
  await BudgetEntry.deleteOne({ _id: req.params.id, user_id: uid(req) })
  res.json({ ok: true })
})

router.post('/budget-entries/generar', async (req: AuthedRequest, res) => {
  const schema = z.object({ mes: z.string() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const mesDate = new Date(`${parsed.data.mes}-01`)
  const salRow = await SalarioHistorial.findOne({ user_id: uid(req), desde: { $lte: mesDate } }).sort({ desde: -1, creado_en: -1 }).lean()
  if (!salRow) return res.status(400).json({ error: 'Configura primero el salario en Más → Salario' })
  const salario = Number(salRow.monto)
  const items = await PlanItem.find({ user_id: uid(req), activo: true }).sort({ orden: 1, nombre: 1 }).lean()
  let created = 0
  for (const p of items) {
    const monto = p.tipo_monto === 'porcentaje' ? Math.round((salario * Number(p.valor) / 100) * 100) / 100 : Number(p.valor)
    const exists = await BudgetEntry.findOne({ user_id: uid(req), plan_item_id: String(p._id), mes: mesDate })
    if (exists) continue
    await BudgetEntry.create({
      user_id: uid(req), mes: mesDate, plan_item_id: String(p._id),
      nombre: p.nombre, grupo: p.grupo, categoria_id: p.categoria_id,
      tipo_monto: p.tipo_monto, valor: p.valor, monto,
    })
    created++
  }
  res.json(created)
})

router.post('/budget-entries/:id/status', async (req: AuthedRequest, res) => {
  const schema = z.object({ metodo: z.string().nullable(), cuentaId: z.string().nullable(), bolsilloId: z.string().nullable().optional() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const { metodo, cuentaId, bolsilloId } = parsed.data
  const entry: any = await BudgetEntry.findOne({ _id: req.params.id, user_id: uid(req) })
  if (!entry) return res.status(404).json({ error: 'Elemento de presupuesto no encontrado' })

  if (metodo === null) {
    if (entry.transaction_id) {
      await Transaction.deleteOne({ _id: entry.transaction_id, user_id: uid(req) })
    }
    let monto = Number(entry.monto)
    if (entry.tipo_monto === 'porcentaje') {
      const sal = await SalarioHistorial.findOne({ user_id: uid(req), desde: { $lte: entry.mes } }).sort({ desde: -1, creado_en: -1 }).lean()
      if (sal) monto = Math.round((Number(sal.monto) * Number(entry.valor) / 100) * 100) / 100
    }
    entry.transaction_id = null
    entry.metodo_pago = null
    entry.monto = monto
    await entry.save()
    return res.json({ ok: true })
  }

  if (!entry.transaction_id) {
    const mesStr = dstr(entry.mes)!
    const fecha = new Date().toISOString().slice(0, 7) === mesStr.slice(0, 7)
      ? new Date().toISOString().slice(0, 10)
      : mesStr
    const tx = await Transaction.create({
      user_id: uid(req), account_id: cuentaId, category_id: entry.categoria_id,
      bolsillo_id: bolsilloId ?? null, monto: Number(entry.monto), tipo: 'gasto',
      fecha: new Date(fecha), nota: entry.nombre,
    })
    entry.transaction_id = String(tx._id)
    entry.metodo_pago = metodo
    await entry.save()
  } else {
    await Transaction.updateOne({ _id: entry.transaction_id, user_id: uid(req) }, { account_id: cuentaId, bolsillo_id: bolsilloId ?? null })
    entry.metodo_pago = metodo
    await entry.save()
  }
  res.json({ ok: true })
})

// ---------- Bolsillos ----------
router.get('/bolsillos', async (req: AuthedRequest, res) => {
  const accountId = req.query.account_id as string | undefined
  const filter: any = { user_id: uid(req) }
  if (accountId) filter.account_id = accountId
  const rows = await Bolsillo.find(filter).sort({ creado_en: -1 }).lean()
  res.json(rows.map((r: any) => ({ ...clean(r), saldo: Number(r.saldo) })))
})

router.post('/bolsillos', async (req: AuthedRequest, res) => {
  const schema = z.object({ account_id: z.string(), nombre: z.string(), saldo: z.number().optional() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const { account_id, nombre, saldo } = parsed.data
  const row = await Bolsillo.create({ user_id: uid(req), account_id, nombre: nombre.trim(), saldo: saldo ?? 0 })
  res.json({ ...clean(row.toObject()), saldo: Number(row.saldo) })
})

router.delete('/bolsillos/:id', async (req: AuthedRequest, res) => {
  await Bolsillo.deleteOne({ _id: req.params.id, user_id: uid(req) })
  res.json({ ok: true })
})

router.patch('/bolsillos/:id/saldo', async (req: AuthedRequest, res) => {
  const schema = z.object({ delta: z.number() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const b = await Bolsillo.findOne({ _id: req.params.id, user_id: uid(req) })
  if (!b) return res.status(404).json({ error: 'No encontrado' })
  b.saldo = Number(b.saldo) + parsed.data.delta
  await b.save()
  res.json({ ok: true })
})

// ---------- Shortcuts ----------
router.get('/shortcuts', async (req: AuthedRequest, res) => {
  const rows = await Shortcut.find({ user_id: uid(req) }).sort({ creado_en: -1 }).lean()
  const accIds = rows.map((r: any) => r.cuenta_id).filter(Boolean)
  const accounts = accIds.length ? await Account.find({ _id: { $in: accIds } }).lean() : []
  const accMap = new Map(accounts.map((a: any) => [String(a._id), a.nombre]))
  res.json(rows.map((r: any) => ({
    id: String(r._id), nombre: r.nombre, cuenta_id: r.cuenta_id,
    ultimo_uso: r.ultimo_uso, cuenta_nombre: r.cuenta_id ? (accMap.get(String(r.cuenta_id)) ?? null) : null,
  })))
})

router.post('/shortcuts', async (req: AuthedRequest, res) => {
  const schema = z.object({ nombre: z.string(), cuenta_id: z.string() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  const token = Array.from(array).map((b) => b.toString(16).padStart(2, '0')).join('')
  const encoder = new TextEncoder()
  const data = encoder.encode(token)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const tokenHash = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
  await Shortcut.create({ user_id: uid(req), token_hash: tokenHash, cuenta_id: parsed.data.cuenta_id, nombre: parsed.data.nombre })
  res.json({ token })
})

router.delete('/shortcuts/:id', async (req: AuthedRequest, res) => {
  await Shortcut.deleteOne({ _id: req.params.id, user_id: uid(req) })
  res.json({ ok: true })
})

// ---------- Debts ----------
router.get('/debts', async (req: AuthedRequest, res) => {
  const rows = await Debt.find({ user_id: uid(req) }).sort({ creado_en: 1 }).lean()
  res.json(rows.map((r: any) => ({
    id: String(r._id),
    nombre: r.nombre,
    monto_total: Number(r.monto_total),
    tasa_interes: Number(r.tasa_interes),
    cuotas: Number(r.cuotas),
    cuota_mensual: Number(r.cuota_mensual),
    seguro: Number(r.seguro ?? 0),
    fecha_inicio: dstr(r.fecha_inicio),
    saldo_pendiente: Number(r.saldo_pendiente),
    plan_item_id: r.plan_item_id,
    abonos: r.abonos ?? [],
  })))
})

router.post('/debts', async (req: AuthedRequest, res) => {
  const schema = z.object({
    nombre: z.string(), monto_total: z.number(), tasa_interes: z.number(), cuotas: z.number(),
    cuota_mensual: z.number(), seguro: z.number().optional(), fecha_inicio: z.string(),
    saldo_pendiente: z.number().optional(), plan_item_id: z.string().nullable().optional(),
    abonos: z.array(z.any()).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const p = parsed.data
  const row = await Debt.create({
    user_id: uid(req), nombre: p.nombre, monto_total: p.monto_total, tasa_interes: p.tasa_interes,
    cuotas: p.cuotas, cuota_mensual: p.cuota_mensual, seguro: p.seguro ?? 0,
    fecha_inicio: new Date(p.fecha_inicio), saldo_pendiente: p.saldo_pendiente ?? p.monto_total,
    plan_item_id: p.plan_item_id ?? null, abonos: p.abonos ?? [],
  })
  res.json({ id: String(row._id) })
})

router.patch('/debts/:id', async (req: AuthedRequest, res) => {
  const schema = z.object({
    nombre: z.string().optional(), monto_total: z.number().optional(), tasa_interes: z.number().optional(),
    cuotas: z.number().optional(), cuota_mensual: z.number().optional(), seguro: z.number().optional(),
    fecha_inicio: z.string().optional(), saldo_pendiente: z.number().optional(),
    plan_item_id: z.string().nullable().optional(), abonos: z.array(z.any()).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const p = parsed.data
  const update: any = {}
  if (p.nombre !== undefined) update.nombre = p.nombre
  if (p.monto_total !== undefined) update.monto_total = p.monto_total
  if (p.tasa_interes !== undefined) update.tasa_interes = p.tasa_interes
  if (p.cuotas !== undefined) update.cuotas = p.cuotas
  if (p.cuota_mensual !== undefined) update.cuota_mensual = p.cuota_mensual
  if (p.seguro !== undefined) update.seguro = p.seguro
  if (p.fecha_inicio !== undefined) update.fecha_inicio = new Date(p.fecha_inicio)
  if (p.saldo_pendiente !== undefined) update.saldo_pendiente = p.saldo_pendiente
  if (p.plan_item_id !== undefined) update.plan_item_id = p.plan_item_id
  if (p.abonos !== undefined) update.abonos = p.abonos
  await Debt.updateOne({ _id: req.params.id, user_id: uid(req) }, update)
  res.json({ ok: true })
})

router.delete('/debts/:id', async (req: AuthedRequest, res) => {
  await Debt.deleteOne({ _id: req.params.id, user_id: uid(req) })
  res.json({ ok: true })
})

router.patch('/debts/:id/saldo', async (req: AuthedRequest, res) => {
  const schema = z.object({ saldo: z.number() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  await Debt.updateOne({ _id: req.params.id, user_id: uid(req) }, { saldo_pendiente: parsed.data.saldo })
  res.json({ ok: true })
})

router.post('/debts/:id/abono', async (req: AuthedRequest, res) => {
  const schema = z.object({ mes: z.number(), monto: z.number(), tipo: z.string() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const debt: any = await Debt.findOne({ _id: req.params.id, user_id: uid(req) })
  if (!debt) return res.status(404).json({ error: 'No encontrado' })
  const current = debt.abonos ?? []
  const nuevos = [...current.filter((a: any) => a.mes !== parsed.data.mes), parsed.data]
  debt.abonos = nuevos
  await debt.save()
  res.json({ ok: true })
})

// ---------- Goals ----------
router.get('/goals', async (req: AuthedRequest, res) => {
  const rows = await Goal.find({ user_id: uid(req) }).sort({ fecha_meta: 1 }).lean()
  res.json(rows.map((r: any) => ({
    id: String(r._id), nombre: r.nombre, objetivo: Number(r.objetivo),
    ahorrado: Number(r.ahorrado), fecha_meta: dstr(r.fecha_meta),
  })))
})

router.post('/goals', async (req: AuthedRequest, res) => {
  const schema = z.object({ nombre: z.string(), objetivo: z.number(), ahorrado: z.number().optional(), fecha_meta: z.string().nullable().optional() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const p = parsed.data
  const row = await Goal.create({ user_id: uid(req), nombre: p.nombre, objetivo: p.objetivo, ahorrado: p.ahorrado ?? 0, fecha_meta: p.fecha_meta ? new Date(p.fecha_meta) : null })
  res.json({ id: String(row._id) })
})

router.patch('/goals/:id', async (req: AuthedRequest, res) => {
  const schema = z.object({ nombre: z.string().optional(), objetivo: z.number().optional(), ahorrado: z.number().optional(), fecha_meta: z.string().nullable().optional() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const p = parsed.data
  const update: any = {}
  if (p.nombre !== undefined) update.nombre = p.nombre
  if (p.objetivo !== undefined) update.objetivo = p.objetivo
  if (p.ahorrado !== undefined) update.ahorrado = p.ahorrado
  if (p.fecha_meta !== undefined) update.fecha_meta = p.fecha_meta ? new Date(p.fecha_meta) : null
  await Goal.updateOne({ _id: req.params.id, user_id: uid(req) }, update)
  res.json({ ok: true })
})

router.delete('/goals/:id', async (req: AuthedRequest, res) => {
  await Goal.deleteOne({ _id: req.params.id, user_id: uid(req) })
  res.json({ ok: true })
})

// ---------- Ingresos adicionales ----------
router.get('/ingresos-adicionales', async (req: AuthedRequest, res) => {
  const mes = req.query.mes as string
  if (!mes) return res.status(400).json({ error: 'mes requerido' })
  const rows = await IngresoAdicional.find({ user_id: uid(req), mes: new Date(`${mes}-01`) }).sort({ creado_en: -1 }).lean()
  res.json(rows.map((r: any) => ({ id: String(r._id), mes: dstr(r.mes), nombre: r.nombre, monto: Number(r.monto) })))
})

router.post('/ingresos-adicionales', async (req: AuthedRequest, res) => {
  const schema = z.object({ mes: z.string(), nombre: z.string(), monto: z.number() })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })
  const p = parsed.data
  await IngresoAdicional.create({ user_id: uid(req), mes: new Date(`${p.mes}-01`), nombre: p.nombre.trim(), monto: p.monto })
  res.json({ ok: true })
})

router.delete('/ingresos-adicionales/:id', async (req: AuthedRequest, res) => {
  await IngresoAdicional.deleteOne({ _id: req.params.id, user_id: uid(req) })
  res.json({ ok: true })
})

export default router
