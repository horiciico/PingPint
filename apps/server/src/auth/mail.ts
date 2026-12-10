import nodemailer from 'nodemailer'

export interface Mail {
  to: string
  subject: string
  text: string
  html: string
}

/** Sends one email. Passed into buildApp, so tests can catch the emails instead. */
export type Mailer = (mail: Mail) => Promise<void>

/** Used when no mailer is given: every send fails and is logged. */
export const noMailer: Mailer = () => Promise.reject(new Error('Mail is not configured'))

/**
 * SMTP from the environment (D-027): Gmail in production (port 587 with STARTTLS and an app
 * password), Mailpit in development and tests (no login).
 */
export function smtpMailer(env: Record<string, string | undefined>): Mailer {
  const { SMTP_HOST, SMTP_PORT = '587', SMTP_USER, SMTP_PASS } = env
  if (!SMTP_HOST) throw new Error('SMTP_HOST is not set')
  const port = Number(SMTP_PORT)
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  })
  const from = { name: 'PingPint', address: SMTP_USER || 'pingpint@localhost' }
  return async (mail) => {
    await transport.sendMail({ from, ...mail })
  }
}

const escape = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The email with the confirmation link, in English and Romanian (D-004, D-027). */
export function verificationMail(to: string, name: string, link: string): Mail {
  const text = [
    `Hi ${name},`,
    '',
    'Confirm your email to finish creating your PingPint account:',
    link,
    'The link works once, for 1 hour. If you did not create an account, ignore this email.',
    '',
    '---',
    '',
    `Salut, ${name},`,
    '',
    'Confirmă adresa de email ca să termini crearea contului PingPint:',
    link,
    'Linkul funcționează o singură dată, timp de 1 oră. Dacă nu ți-ai creat un cont, ignoră acest email.',
  ].join('\n')

  const who = escape(name)
  const href = escape(link)
  const button = (label: string) =>
    `<p><a href="${href}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#f5a524;color:#1a1204;font-weight:600;text-decoration:none">${label}</a></p>`
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#1c1917;max-width:520px">
<p>Hi ${who},</p>
<p>Confirm your email to finish creating your PingPint account.</p>
${button('Confirm my email')}
<p style="color:#57534e;font-size:13px">The link works once, for 1 hour. If you did not create an account, ignore this email.</p>
<hr style="border:0;border-top:1px solid #e7e5e4;margin:24px 0">
<p>Salut, ${who},</p>
<p>Confirmă adresa de email ca să termini crearea contului PingPint.</p>
${button('Confirmă emailul')}
<p style="color:#57534e;font-size:13px">Linkul funcționează o singură dată, timp de 1 oră. Dacă nu ți-ai creat un cont, ignoră acest email.</p>
<p style="color:#57534e;font-size:13px;word-break:break-all">${href}</p>
</div>`

  return { to, subject: 'Confirm your PingPint email · Confirmă emailul PingPint', text, html }
}
