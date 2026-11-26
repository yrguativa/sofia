import nodemailer from 'nodemailer'

function transporter() {
  if (!process.env.SMTP_HOST) return null
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  })
}

export async function sendMail(to: string, subject: string, html: string) {
  const t = transporter()
  if (!t) {
    console.log(`[email disabled] To: ${to}\nSubject: ${subject}\n${html}`)
    return
  }
  await t.sendMail({ from: process.env.SMTP_FROM || 'no-reply@finanzas.app', to, subject, html })
}
