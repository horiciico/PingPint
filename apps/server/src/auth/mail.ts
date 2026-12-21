import type { Language } from '@pingpint/shared'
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
  subject: string
  hi: string
  body: string
  button: string
  note: string
}

/** One email in one language (D-029), with a button and the plain link. */
function compose(to: string, name: string, link: string, language: Language, words: Words): Mail {
  const text = [`${words.hi} ${name},`, '', words.body, link, words.note].join('\n')
  const href = escape(link)
  // Served by the site itself (apps/web/public), so it has the same address as the link.
  const logo = escape(`${link.slice(0, link.lastIndexOf('/'))}/apple-touch-icon.png`)
  // lang tells screen readers which voice to use.
  const html = `<div lang="${language}" style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#1c1917;max-width:520px">
<p><img src="${logo}" alt="" width="48" height="48" style="vertical-align:middle;margin-right:10px"><span style="vertical-align:middle;font-size:20px;font-weight:600">PingPint</span></p>
<p>${escape(words.hi)} ${escape(name)},</p>
<p>${escape(words.body)}</p>
<p><a href="${href}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#f5a524;color:#1a1204;font-weight:600;text-decoration:none">${escape(words.button)}</a></p>
<p style="color:#57534e;font-size:13px">${escape(words.note)}</p>
<p style="color:#57534e;font-size:13px;word-break:break-all">${href}</p>
</div>`

  return { to, subject: words.subject, text, html }
}

/** The email with the confirmation link (D-027). */
export const verificationMail = (to: string, name: string, link: string, language: Language) =>
  compose(to, name, link, language, {
    en: {
      subject: 'Confirm your PingPint email',
      hi: 'Hi',
      body: 'Confirm your email to finish creating your PingPint account.',
      button: 'Confirm my email',
      note: 'The link works once, for 1 hour. If you did not create an account, ignore this email.',
    },
    ro: {
      subject: 'Confirmă emailul PingPint',
      hi: 'Salut,',
      body: 'Confirmă adresa de email ca să termini crearea contului PingPint.',
      button: 'Confirmă emailul',
      note: 'Linkul funcționează o singură dată, timp de 1 oră. Dacă nu ți-ai creat un cont, ignoră acest email.',
    },
  }[language])

/** The email with the password reset link (D-028). */
export const resetMail = (to: string, name: string, link: string, language: Language) =>
  compose(to, name, link, language, {
    en: {
      subject: 'Reset your PingPint password',
      hi: 'Hi',
      body: 'Someone asked to reset the password of your PingPint account. Choose a new password here:',
      button: 'Choose a new password',
      note: 'The link works once, for 1 hour. If you did not ask for this, ignore this email; your password stays the same.',
    },
    ro: {
      subject: 'Resetează parola PingPint',
      hi: 'Salut,',
      body: 'Cineva a cerut resetarea parolei contului tău PingPint. Alege o parolă nouă aici:',
      button: 'Alege o parolă nouă',
      note: 'Linkul funcționează o singură dată, timp de 1 oră. Dacă nu ai cerut asta, ignoră acest email; parola rămâne aceeași.',
    },
  }[language])

/** Tells the owner that the password changed, with a link to reset it again (D-028). */
export const passwordChangedMail = (to: string, name: string, link: string, language: Language) =>
  compose(to, name, link, language, {
    en: {
      subject: 'Your PingPint password was changed',
      hi: 'Hi',
      body: 'The password of your PingPint account was just changed, and every device was logged out.',
      button: 'Reset my password',
      note: "If this wasn't you, reset your password now with the link above.",
    },
    ro: {
      subject: 'Parola PingPint a fost schimbată',
      hi: 'Salut,',
      body: 'Parola contului tău PingPint tocmai a fost schimbată și toate dispozitivele au fost deconectate.',
      button: 'Resetează parola',
      note: 'Dacă nu ai fost tu, resetează parola acum cu linkul de mai sus.',
    },
  }[language])

interface DeletedWords {
  hi: string
  body: string
  reasonLabel: string
  note: string
}

/**
 * Tells someone that an admin deleted something of theirs, and why (D-034). They are not on the
 * site at that moment and their language is unknown, so it is Romanian first and English second
 * (D-035).
 */
function deletedMail(to: string, name: string, subject: string, reason: string, appUrl: string, words: Record<Language, DeletedWords>): Mail {
  const languages: Language[] = ['ro', 'en']
  const blocks = languages.map((language) => ({ language, ...words[language], hi: `${words[language].hi} ${name},` }))
  const text = blocks.map((b) => [b.hi, '', b.body, `${b.reasonLabel} ${reason}`, '', b.note].join('\n')).join('\n\n---\n\n')
  const logo = escape(`${appUrl.replace(/\/$/, '')}/apple-touch-icon.png`)
  const section = (b: (typeof blocks)[number]) => `<div lang="${b.language}">
<p>${escape(b.hi)}</p>
<p>${escape(b.body)}</p>
<p style="margin-bottom:4px;color:#57534e;font-size:13px">${escape(b.reasonLabel)}</p>
<blockquote style="margin:0;padding:8px 14px;border-left:3px solid #f5a524;white-space:pre-wrap;overflow-wrap:anywhere">${escape(reason)}</blockquote>
<p style="color:#57534e;font-size:13px">${escape(b.note)}</p>
</div>`
  // lang on each block tells screen readers which voice to use.
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#1c1917;max-width:520px">
<p><img src="${logo}" alt="" width="48" height="48" style="vertical-align:middle;margin-right:10px"><span style="vertical-align:middle;font-size:20px;font-weight:600">PingPint</span></p>
${blocks.map(section).join('\n<hr style="border:0;border-top:1px solid #d6d3d1;margin:20px 0">\n')}
</div>`
  return { to, subject, text, html }
}

/** Tells a host that an admin deleted their quiz, and why. */
export function quizDeletedMail(to: string, name: string, title: string, reason: string, appUrl: string): Mail {
  const body = (shown: (untitled: string) => string): Record<Language, DeletedWords> => ({
    ro: {
      hi: 'Salut,',
      body: `Quiz-ul tău „${shown('Quiz fără titlu')}” a fost șters de un administrator PingPint.`,
      reasonLabel: 'Motivul:',
      note: 'Quiz-ul și întrebările lui nu mai pot fi recuperate.',
    },
    en: {
      hi: 'Hi',
      body: `Your quiz “${shown('Untitled quiz')}” was deleted by a PingPint administrator.`,
      reasonLabel: 'Reason:',
      note: 'The quiz and its questions cannot be recovered.',
    },
  })
  return deletedMail(to, name, 'Quiz-ul tău a fost șters · Your quiz was deleted', reason, appUrl, body((untitled) => title || untitled))
}

/** Tells a user that an admin deleted their account, with its quizzes, and why. */
export function accountDeletedMail(to: string, name: string, reason: string, appUrl: string): Mail {
  return deletedMail(to, name, 'Contul tău PingPint a fost șters · Your PingPint account was deleted', reason, appUrl, {
    ro: {
      hi: 'Salut,',
      body: 'Contul tău PingPint și quiz-urile lui au fost șterse de un administrator PingPint.',
      reasonLabel: 'Motivul:',
      note: 'Nu mai putem recupera contul sau quiz-urile. Te poți înregistra din nou cu aceeași adresă de email.',
    },
    en: {
      hi: 'Hi',
      body: 'Your PingPint account and its quizzes were deleted by a PingPint administrator.',
      reasonLabel: 'Reason:',
      note: 'The account and its quizzes cannot be recovered. You can register again with the same email address.',
    },
  })
}
