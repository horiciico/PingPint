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

interface Words {
  hi: string
  body: string
  button: string
  note: string
}

/** One email in English, then Romanian (D-004), with a button and the plain link. */
function bilingual(to: string, subject: string, name: string, link: string, en: Words, ro: Words): Mail {
  const text = [en, ro]
    .map((w) => [`${w.hi} ${name},`, '', w.body, link, w.note].join('\n'))
    .join('\n\n---\n\n')

  const who = escape(name)
  const href = escape(link)
  // lang tells screen readers which voice to use for each half.
  const part = (w: Words, lang: string) => `<div lang="${lang}">
<p>${escape(w.hi)} ${who},</p>
<p>${escape(w.body)}</p>
<p><a href="${href}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#f5a524;color:#1a1204;font-weight:600;text-decoration:none">${escape(w.button)}</a></p>
<p style="color:#57534e;font-size:13px">${escape(w.note)}</p>
</div>`
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#1c1917;max-width:520px">
${part(en, 'en')}
<hr style="border:0;border-top:1px solid #e7e5e4;margin:24px 0">
${part(ro, 'ro')}
<p style="color:#57534e;font-size:13px;word-break:break-all">${href}</p>
</div>`

  return { to, subject, text, html }
}

/** The email with the confirmation link (D-027). */
export const verificationMail = (to: string, name: string, link: string) =>
  bilingual(
    to,
    'Confirm your PingPint email · Confirmă emailul PingPint',
    name,
    link,
    {
      hi: 'Hi',
      body: 'Confirm your email to finish creating your PingPint account.',
      button: 'Confirm my email',
      note: 'The link works once, for 1 hour. If you did not create an account, ignore this email.',
    },
    {
      hi: 'Salut,',
      body: 'Confirmă adresa de email ca să termini crearea contului PingPint.',
      button: 'Confirmă emailul',
      note: 'Linkul funcționează o singură dată, timp de 1 oră. Dacă nu ți-ai creat un cont, ignoră acest email.',
    },
  )

/** The email with the password reset link (D-028). */
export const resetMail = (to: string, name: string, link: string) =>
  bilingual(
    to,
    'Reset your PingPint password · Resetează parola PingPint',
    name,
    link,
    {
      hi: 'Hi',
      body: 'Someone asked to reset the password of your PingPint account. Choose a new password here:',
      button: 'Choose a new password',
      note: 'The link works once, for 1 hour. If you did not ask for this, ignore this email; your password stays the same.',
    },
    {
      hi: 'Salut,',
      body: 'Cineva a cerut resetarea parolei contului tău PingPint. Alege o parolă nouă aici:',
      button: 'Alege o parolă nouă',
      note: 'Linkul funcționează o singură dată, timp de 1 oră. Dacă nu ai cerut asta, ignoră acest email; parola rămâne aceeași.',
    },
  )

/** Tells the owner that the password changed, with a link to reset it again (D-028). */
export const passwordChangedMail = (to: string, name: string, link: string) =>
  bilingual(
    to,
    'Your PingPint password was changed · Parola PingPint a fost schimbată',
    name,
    link,
    {
      hi: 'Hi',
      body: 'The password of your PingPint account was just changed, and every device was logged out.',
      button: 'Reset my password',
      note: "If this wasn't you, reset your password now with the link above.",
    },
    {
      hi: 'Salut,',
      body: 'Parola contului tău PingPint tocmai a fost schimbată și toate dispozitivele au fost deconectate.',
      button: 'Resetează parola',
      note: 'Dacă nu ai fost tu, resetează parola acum cu linkul de mai sus.',
    },
  )
