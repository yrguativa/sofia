import { apiFetch } from './api'
import type {
  Account,
  AccountInput,
  BudgetEntry,
  Debt,
  DebtInput,
  Category,
  CategoryType,
  Goal,
  GoalInput,
  MontoTipo,
  PlanItem,
  PlanItemInput,
  Profile,
  Transaction,
  TransactionInput,
} from './types'

export async function getProfile(): Promise<Profile> {
  return apiFetch('/api/profile')
}

export async function updateProfile(patch: { nombre?: string; moneda?: string; dia_pago?: number; onboarding_visto?: boolean }) {
  await apiFetch('/api/profile', { method: 'PATCH', body: JSON.stringify(patch) })
}

export async function listAccounts(): Promise<Account[]> {
  return apiFetch('/api/accounts')
}

export async function saveAccount(input: AccountInput, id?: string) {
  if (id) await apiFetch(`/api/accounts/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
  else await apiFetch('/api/accounts', { method: 'POST', body: JSON.stringify(input) })
}

export async function deleteAccount(id: string) {
  await apiFetch(`/api/accounts/${id}`, { method: 'DELETE' })
}

export async function listCategories(): Promise<Category[]> {
  return apiFetch('/api/categories')
}

export async function createCategory(nombre: string, tipo: CategoryType, icono: string | null) {
  await apiFetch('/api/categories', { method: 'POST', body: JSON.stringify({ nombre, tipo, icono }) })
}

export async function deleteCategory(id: string) {
  await apiFetch(`/api/categories/${id}`, { method: 'DELETE' })
}

export async function listTransactions(range?: { from: string; to: string }): Promise<Transaction[]> {
  const params = new URLSearchParams()
  if (range?.from) params.set('from', range.from)
  if (range?.to) params.set('to', range.to)
  const qs = params.toString() ? `?${params.toString()}` : ''
  return apiFetch(`/api/transactions${qs}`)
}

export async function saveTransaction(input: TransactionInput, id?: string) {
  if (id) await apiFetch(`/api/transactions/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
  else await apiFetch('/api/transactions', { method: 'POST', body: JSON.stringify(input) })
}

export async function deleteTransaction(id: string) {
  await apiFetch(`/api/transactions/${id}`, { method: 'DELETE' })
}

export async function listPlanItems(): Promise<PlanItem[]> {
  return apiFetch('/api/plan-items')
}

export async function savePlanItem(input: PlanItemInput, id?: string) {
  if (id) await apiFetch(`/api/plan-items/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
  else await apiFetch('/api/plan-items', { method: 'POST', body: JSON.stringify(input) })
}

export async function deletePlanItem(id: string) {
  await apiFetch(`/api/plan-items/${id}`, { method: 'DELETE' })
}

export async function updatePlanItemOrden(id: string, orden: number) {
  await apiFetch(`/api/plan-items/${id}/orden`, { method: 'PATCH', body: JSON.stringify({ orden }) })
}

export async function getSalario(mes: string): Promise<number | null> {
  return apiFetch(`/api/salario?mes=${encodeURIComponent(mes)}`)
}

export async function saveSalario(mes: string, salario: number) {
  await apiFetch('/api/salario', { method: 'POST', body: JSON.stringify({ mes, salario }) })
}

export async function listEntries(mes: string): Promise<BudgetEntry[]> {
  return apiFetch(`/api/budget-entries?mes=${encodeURIComponent(mes)}`)
}

export async function generarMes(mes: string): Promise<number> {
  const res = await apiFetch('/api/budget-entries/generar', { method: 'POST', body: JSON.stringify({ mes }) })
  return Number(res)
}

export async function setEntryStatus(id: string, metodo: string | null, cuentaId: string | null, bolsilloId: string | null = null) {
  await apiFetch(`/api/budget-entries/${id}/status`, { method: 'POST', body: JSON.stringify({ metodo, cuentaId, bolsilloId }) })
}

export async function updateEntry(
  id: string,
  patch: { tipo_monto: MontoTipo; valor: number; monto: number },
) {
  await apiFetch(`/api/budget-entries/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
}

export async function createBudgetEntry(
  mes: string,
  input: {
    nombre: string
    grupo: string
    categoria_id: string | null
    tipo_monto: MontoTipo
    valor: number
    monto: number
  },
) {
  await apiFetch('/api/budget-entries', { method: 'POST', body: JSON.stringify({ mes, ...input }) })
}

export async function deleteEntry(id: string) {
  await apiFetch(`/api/budget-entries/${id}`, { method: 'DELETE' })
}

export async function listSalarioHistorial(): Promise<any[]> {
  return apiFetch('/api/salario-historial')
}

export async function saveSalarioHistorial(desde: string, monto: number) {
  await apiFetch('/api/salario-historial', { method: 'POST', body: JSON.stringify({ desde, monto }) })
}

export async function deleteSalarioHistorial(id: string) {
  await apiFetch(`/api/salario-historial/${id}`, { method: 'DELETE' })
}

export async function listIngresosAdicionales(mes: string): Promise<any[]> {
  return apiFetch(`/api/ingresos-adicionales?mes=${encodeURIComponent(mes)}`)
}

export async function saveIngresoAdicional(mes: string, nombre: string, monto: number) {
  await apiFetch('/api/ingresos-adicionales', { method: 'POST', body: JSON.stringify({ mes, nombre, monto }) })
}

export async function deleteIngresoAdicional(id: string) {
  await apiFetch(`/api/ingresos-adicionales/${id}`, { method: 'DELETE' })
}

export async function listBolsillos(accountId?: string): Promise<any[]> {
  const qs = accountId ? `?account_id=${encodeURIComponent(accountId)}` : ''
  return apiFetch(`/api/bolsillos${qs}`)
}

export async function saveBolsillo(accountId: string, nombre: string, saldo: number) {
  await apiFetch('/api/bolsillos', { method: 'POST', body: JSON.stringify({ account_id: accountId, nombre, saldo }) })
}

export async function deleteBolsillo(id: string) {
  await apiFetch(`/api/bolsillos/${id}`, { method: 'DELETE' })
}

export async function updateBolsilloSaldo(id: string, delta: number) {
  await apiFetch(`/api/bolsillos/${id}/saldo`, { method: 'PATCH', body: JSON.stringify({ delta }) })
}

export async function listShortcuts(): Promise<any[]> {
  const rows = await apiFetch('/api/shortcuts')
  return rows.map((r: any) => ({ ...r, cuenta_nombre: r.cuenta_nombre ?? null }))
}

export async function saveShortcut(nombre: string, cuentaId: string) {
  return apiFetch('/api/shortcuts', { method: 'POST', body: JSON.stringify({ nombre, cuenta_id: cuentaId }) })
}

export async function deleteShortcut(id: string) {
  await apiFetch(`/api/shortcuts/${id}`, { method: 'DELETE' })
}

export async function listDebts(): Promise<Debt[]> {
  return apiFetch('/api/debts')
}

export async function saveDebt(input: DebtInput, id?: string) {
  if (id) await apiFetch(`/api/debts/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
  else await apiFetch('/api/debts', { method: 'POST', body: JSON.stringify(input) })
}

export async function deleteDebt(id: string) {
  await apiFetch(`/api/debts/${id}`, { method: 'DELETE' })
}

export async function updateDebtSaldo(id: string, saldo: number) {
  await apiFetch(`/api/debts/${id}/saldo`, { method: 'PATCH', body: JSON.stringify({ saldo }) })
}

export async function addDebtAbono(debtId: string, abono: { mes: number; monto: number; tipo: 'cuota' | 'plazo' }) {
  await apiFetch(`/api/debts/${debtId}/abono`, { method: 'POST', body: JSON.stringify(abono) })
}

export async function listGoals(): Promise<Goal[]> {
  return apiFetch('/api/goals')
}

export async function saveGoal(input: GoalInput, id?: string) {
  if (id) await apiFetch(`/api/goals/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
  else await apiFetch('/api/goals', { method: 'POST', body: JSON.stringify(input) })
}

export async function deleteGoal(id: string) {
  await apiFetch(`/api/goals/${id}`, { method: 'DELETE' })
}
