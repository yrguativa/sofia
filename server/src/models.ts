import mongoose, { Schema, Document } from 'mongoose'

const opts = { toJSON: { virtuals: true }, toObject: { virtuals: true }, timestamps: false }

export interface IUser extends Document {
  email: string
  password_hash: string
  nombre?: string | null
  moneda: string
  dia_pago: number
  onboarding_visto: boolean
  email_verified: boolean
  creado_en: Date
}
export const User = mongoose.model<IUser>('User', new Schema({
  email: { type: String, required: true, unique: true },
  password_hash: { type: String, required: true },
  nombre: { type: String, default: null },
  moneda: { type: String, default: 'COP' },
  dia_pago: { type: Number, default: 25 },
  onboarding_visto: { type: Boolean, default: false },
  email_verified: { type: Boolean, default: true },
  creado_en: { type: Date, default: () => new Date() },
}, opts))

export interface IMfaFactor extends Document {
  user_id: string
  secret: string
  friendly_name?: string
  status: string
  creado_en: Date
}
export const MfaFactor = mongoose.model<IMfaFactor>('MfaFactor', new Schema({
  user_id: { type: String, required: true, index: true },
  secret: { type: String, required: true },
  friendly_name: { type: String },
  status: { type: String, enum: ['unverified', 'verified'], default: 'unverified' },
  creado_en: { type: Date, default: () => new Date() },
}, opts))

export interface IResetToken extends Document {
  user_id: string
  token_hash: string
  expires_at: Date
  used: boolean
  creado_en: Date
}
export const ResetToken = mongoose.model<IResetToken>('ResetToken', new Schema({
  user_id: { type: String, required: true },
  token_hash: { type: String, required: true, index: true },
  expires_at: { type: Date, required: true },
  used: { type: Boolean, default: false },
  creado_en: { type: Date, default: () => new Date() },
}, opts))

export interface IAccount extends Document {
  user_id: string
  nombre: string
  tipo: string
  saldo_inicial: number
  creado_en: Date
}
export const Account = mongoose.model<IAccount>('Account', new Schema({
  user_id: { type: String, required: true, index: true },
  nombre: { type: String, required: true },
  tipo: { type: String, required: true },
  saldo_inicial: { type: Number, default: 0 },
  creado_en: { type: Date, default: () => new Date() },
}, opts))

export interface ICategory extends Document {
  user_id: string | null
  nombre: string
  tipo: string
  icono: string | null
}
export const Category = mongoose.model<ICategory>('Category', new Schema({
  user_id: { type: String, default: null },
  nombre: { type: String, required: true },
  tipo: { type: String, required: true },
  icono: { type: String, default: null },
}, opts))

export interface ITransaction extends Document {
  user_id: string
  account_id: string
  cuenta_destino_id: string | null
  category_id: string | null
  bolsillo_id: string | null
  monto: number
  tipo: string
  fecha: Date
  nota: string | null
  creado_en: Date
}
export const Transaction = mongoose.model<ITransaction>('Transaction', new Schema({
  user_id: { type: String, required: true, index: true },
  account_id: { type: String, required: true },
  cuenta_destino_id: { type: String, default: null },
  category_id: { type: String, default: null },
  bolsillo_id: { type: String, default: null },
  monto: { type: Number, required: true },
  tipo: { type: String, required: true },
  fecha: { type: Date, default: () => new Date() },
  nota: { type: String, default: null },
  creado_en: { type: Date, default: () => new Date() },
}, opts))

export interface IPlanItem extends Document {
  user_id: string
  nombre: string
  grupo: string
  categoria_id: string | null
  tipo_monto: string
  valor: number
  activo: boolean
  orden: number
  debt_id: string | null
  goal_id: string | null
  creado_en: Date
}
export const PlanItem = mongoose.model<IPlanItem>('PlanItem', new Schema({
  user_id: { type: String, required: true, index: true },
  nombre: { type: String, required: true },
  grupo: { type: String, required: true },
  categoria_id: { type: String, default: null },
  tipo_monto: { type: String, required: true },
  valor: { type: Number, required: true },
  activo: { type: Boolean, default: true },
  orden: { type: Number, default: 0 },
  debt_id: { type: String, default: null },
  goal_id: { type: String, default: null },
  creado_en: { type: Date, default: () => new Date() },
}, opts))

export interface IBudgetEntry extends Document {
  user_id: string
  mes: Date
  plan_item_id: string | null
  nombre: string
  grupo: string
  categoria_id: string | null
  tipo_monto: string
  valor: number
  monto: number
  transaction_id: string | null
  metodo_pago: string | null
  bolsillo_id: string | null
  debt_id: string | null
  goal_id: string | null
}
export const BudgetEntry = mongoose.model<IBudgetEntry>('BudgetEntry', new Schema({
  user_id: { type: String, required: true, index: true },
  mes: { type: Date, required: true },
  plan_item_id: { type: String, default: null },
  nombre: { type: String, required: true },
  grupo: { type: String, required: true },
  categoria_id: { type: String, default: null },
  tipo_monto: { type: String, required: true },
  valor: { type: Number, required: true },
  monto: { type: Number, required: true },
  transaction_id: { type: String, default: null },
  metodo_pago: { type: String, default: null },
  bolsillo_id: { type: String, default: null },
  debt_id: { type: String, default: null },
  goal_id: { type: String, default: null },
}, opts))

export interface ISalarioHistorial extends Document {
  user_id: string
  desde: Date
  monto: number
  creado_en: Date
}
export const SalarioHistorial = mongoose.model<ISalarioHistorial>('SalarioHistorial', new Schema({
  user_id: { type: String, required: true, index: true },
  desde: { type: Date, required: true },
  monto: { type: Number, required: true },
  creado_en: { type: Date, default: () => new Date() },
}, opts))

export interface IIngresoAdicional extends Document {
  user_id: string
  mes: Date
  nombre: string
  monto: number
  creado_en: Date
}
export const IngresoAdicional = mongoose.model<IIngresoAdicional>('IngresoAdicional', new Schema({
  user_id: { type: String, required: true, index: true },
  mes: { type: Date, required: true },
  nombre: { type: String, required: true },
  monto: { type: Number, required: true },
  creado_en: { type: Date, default: () => new Date() },
}, opts))

export interface IBolsillo extends Document {
  user_id: string
  account_id: string
  nombre: string
  saldo: number
  creado_en: Date
}
export const Bolsillo = mongoose.model<IBolsillo>('Bolsillo', new Schema({
  user_id: { type: String, required: true, index: true },
  account_id: { type: String, required: true },
  nombre: { type: String, required: true },
  saldo: { type: Number, default: 0 },
  creado_en: { type: Date, default: () => new Date() },
}, opts))

export interface IShortcut extends Document {
  user_id: string
  token_hash: string
  cuenta_id: string | null
  nombre: string
  ultimo_uso: Date | null
  creado_en: Date
}
export const Shortcut = mongoose.model<IShortcut>('Shortcut', new Schema({
  user_id: { type: String, required: true, index: true },
  token_hash: { type: String, required: true },
  cuenta_id: { type: String, default: null },
  nombre: { type: String, required: true },
  ultimo_uso: { type: Date, default: null },
  creado_en: { type: Date, default: () => new Date() },
}, opts))

export interface IDebt extends Document {
  user_id: string
  nombre: string
  monto_total: number
  tasa_interes: number
  cuotas: number
  cuota_mensual: number
  seguro: number
  fecha_inicio: Date
  saldo_pendiente: number
  plan_item_id: string | null
  abonos: { mes: number; monto: number; tipo: string }[]
  creado_en: Date
}
export const Debt = mongoose.model<IDebt>('Debt', new Schema({
  user_id: { type: String, required: true, index: true },
  nombre: { type: String, required: true },
  monto_total: { type: Number, required: true },
  tasa_interes: { type: Number, default: 0 },
  cuotas: { type: Number, required: true },
  cuota_mensual: { type: Number, default: 0 },
  seguro: { type: Number, default: 0 },
  fecha_inicio: { type: Date, required: true },
  saldo_pendiente: { type: Number, required: true },
  plan_item_id: { type: String, default: null },
  abonos: { type: [new Schema({ mes: Number, monto: Number, tipo: String }, { _id: false })], default: [] },
  creado_en: { type: Date, default: () => new Date() },
}, opts))

export interface IGoal extends Document {
  user_id: string
  nombre: string
  objetivo: number
  ahorrado: number
  fecha_meta: Date | null
  creado_en: Date
}
export const Goal = mongoose.model<IGoal>('Goal', new Schema({
  user_id: { type: String, required: true, index: true },
  nombre: { type: String, required: true },
  objetivo: { type: Number, required: true },
  ahorrado: { type: Number, default: 0 },
  fecha_meta: { type: Date, default: null },
  creado_en: { type: Date, default: () => new Date() },
}, opts))
