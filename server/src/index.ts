import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { connectMongo } from './db/mongo.js'
import { Category } from './models.js'
import authRouter from './routes/auth.js'
import apiRouter from './routes/api.js'

dotenv.config()

const app = express()
const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173'
const frontendOrigin = new URL(frontendUrl).origin

app.use(cors({
  origin: (origin, callback) => {
    // Los navegadores envían solo el origen (sin path ni barra final).
    if (!origin || origin === frontendOrigin) return callback(null, true)
    return callback(new Error('Origen no permitido por CORS'))
  },
  credentials: true,
}))
app.use(express.json())

app.get('/health', (_req, res) => res.json({ ok: true }))

app.use('/api/auth', authRouter)
app.use('/api', apiRouter)

const port = Number(process.env.PORT || 4000)

async function main() {
  await connectMongo()
  // seed categories
  const seeds = [
    { nombre: 'Salario', tipo: 'ingreso', icono: '💼' },
    { nombre: 'Otros ingresos', tipo: 'ingreso', icono: '💰' },
    { nombre: 'Alimentación', tipo: 'gasto', icono: '🍽️' },
    { nombre: 'Transporte', tipo: 'gasto', icono: '🚌' },
    { nombre: 'Vivienda', tipo: 'gasto', icono: '🏠' },
    { nombre: 'Servicios', tipo: 'gasto', icono: '💡' },
    { nombre: 'Salud', tipo: 'gasto', icono: '🩺' },
    { nombre: 'Entretenimiento', tipo: 'gasto', icono: '🎬' },
    { nombre: 'Compras', tipo: 'gasto', icono: '🛍️' },
    { nombre: 'Otros gastos', tipo: 'gasto', icono: '📦' },
    { nombre: 'Ahorro', tipo: 'gasto', icono: '🐷' },
  ]
  for (const s of seeds) {
    const exists = await Category.findOne({ user_id: null, nombre: s.nombre, tipo: s.tipo })
    if (!exists) await Category.create({ user_id: null, ...s })
  }
  app.listen(port, () => {
    console.log(`Finanzas API listening on ${port}`)
  })
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
