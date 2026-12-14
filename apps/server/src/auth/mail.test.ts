import { afterEach, describe, expect, it, vi } from 'vitest'

const nodemailer = vi.hoisted(() => ({ sendMail: vi.fn(), createTransport: vi.fn() }))
vi.mock('nodemailer', () => ({ default: { createTransport: nodemailer.createTransport } }))

const { noMailer, passwordChangedMail, resetMail, smtpMailer, verificationMail } = await import('./mail.js')

/** What only the other language would say, per mail. */
const cases = [
  {
    name: 'verificationMail',
    build: verificationMail,
    link: 'https://pp.test/verify?token=abc',
    en: { subject: 'Confirm your PingPint email', words: ['Hi Ana,', 'Confirm my email', '1 hour'] },
    ro: { subject: 'Confirmă emailul PingPint', words: ['Salut, Ana,', 'Confirmă emailul', '1 oră'] },
  },
  {
    name: 'resetMail',
    build: resetMail,
    link: 'https://pp.test/reset-password?token=abc',
    en: { subject: 'Reset your PingPint password', words: ['Hi Ana,', 'Choose a new password', '1 hour'] },
    ro: { subject: 'Resetează parola PingPint', words: ['Salut, Ana,', 'Alege o parolă nouă', '1 oră'] },
  },
  {
    name: 'passwordChangedMail',
    build: passwordChangedMail,
    link: 'https://pp.test/forgot-password',
    en: { subject: 'Your PingPint password was changed', words: ['Hi Ana,', 'Reset my password', "If this wasn't you"] },
    ro: { subject: 'Parola PingPint a fost schimbată', words: ['Salut, Ana,', 'Resetează parola', 'Dacă nu ai fost tu'] },
  },
]

describe.each(cases)('$name', ({ build, link, ...texts }) => {
  it.each(['en', 'ro'] as const)('is written in %s only, with the link in text and HTML', (language) => {
    const mail = build('ana@example.com', 'Ana', link, language)
    const other = texts[language === 'en' ? 'ro' : 'en']
    expect(mail.to).toBe('ana@example.com')
    expect(mail.subject).toBe(texts[language].subject)
    // The button label is only in the HTML; the plain text has the link itself.
    for (const words of texts[language].words) expect(mail.text.includes(words) || mail.html.includes(words), words).toBe(true)
    for (const words of other.words) {
      expect(mail.text).not.toContain(words)
      expect(mail.html).not.toContain(words)
    }
    expect(mail.text).toContain(link)
    expect(mail.html).toContain(`href="${link}"`)
    // Tells screen readers which voice to use.
    expect(mail.html).toContain(`<div lang="${language}"`)
  })
})

it.each(cases)('$name shows the PingPint logo, loaded from the site the link goes to', ({ build, link }) => {
  const { html } = build('ana@example.com', 'Ana', link, 'en')
  expect(html).toContain('<img src="https://pp.test/apple-touch-icon.png" alt="" width="48" height="48"')
  // The name is text, so it is there when a mail app blocks images.
  expect(html).toContain('>PingPint</span>')
})

it('escapes the name in the HTML', () => {
  const html = verificationMail('x@example.com', '<b>Ana</b> & co', 'https://pp.test/verify?token=abc', 'en').html
  expect(html).toContain('&lt;b&gt;Ana&lt;/b&gt; &amp; co')
  expect(html).not.toContain('<b>Ana</b>')
})

describe('smtpMailer', () => {
  afterEach(() => vi.resetAllMocks())
  const message = { to: 'ana@example.com', subject: 's', text: 't', html: 'h' }

  it('refuses to start without an SMTP host', () => {
    expect(() => smtpMailer({})).toThrow('SMTP_HOST is not set')
  })

  it('sends through Gmail-style SMTP with a login, from PingPint', async () => {
    nodemailer.createTransport.mockReturnValue({ sendMail: nodemailer.sendMail })
    const send = smtpMailer({ SMTP_HOST: 'smtp.gmail.com', SMTP_USER: 'pp@gmail.com', SMTP_PASS: 'app-password' })
    expect(nodemailer.createTransport).toHaveBeenCalledWith({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: { user: 'pp@gmail.com', pass: 'app-password' },
    })
    await send(message)
    expect(nodemailer.sendMail).toHaveBeenCalledWith({ from: { name: 'PingPint', address: 'pp@gmail.com' }, ...message })
  })

  it('uses TLS on port 465, and no login when there is no user (Mailpit)', () => {
    smtpMailer({ SMTP_HOST: 'smtp.example.com', SMTP_PORT: '465' })
    expect(nodemailer.createTransport).toHaveBeenLastCalledWith(expect.objectContaining({ port: 465, secure: true, auth: undefined }))
  })
})

describe('noMailer', () => {
  it('fails, so a missing mail setup is logged', async () => {
    await expect(noMailer(verificationMail('a@b.c', 'A', 'l', 'en'))).rejects.toThrow('Mail is not configured')
  })
})
