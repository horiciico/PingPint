import { afterEach, describe, expect, it, vi } from 'vitest'

const nodemailer = vi.hoisted(() => ({ sendMail: vi.fn(), createTransport: vi.fn() }))
vi.mock('nodemailer', () => ({ default: { createTransport: nodemailer.createTransport } }))

const { accountDeletedMail, noMailer, passwordChangedMail, quizDeletedMail, resetMail, smtpMailer, verificationMail } = await import('./mail.js')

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

describe('quizDeletedMail (D-035)', () => {
  const mail = quizDeletedMail('ana@example.com', 'Ana', 'Pub night', 'Insults other players.', 'https://pp.test')

  it('is written in Romanian first and English second, in one message', () => {
    expect(mail.to).toBe('ana@example.com')
    expect(mail.subject).toBe('Quiz-ul tău a fost șters · Your quiz was deleted')
    for (const part of [mail.text, mail.html]) {
      expect(part.indexOf('Salut, Ana')).toBeGreaterThanOrEqual(0)
      expect(part.indexOf('Salut, Ana')).toBeLessThan(part.indexOf('Hi Ana'))
      expect(part.indexOf('Motiv')).toBeLessThan(part.indexOf('Reason'))
      expect(part).toContain('Pub night')
      expect(part).toContain('Insults other players.')
    }
    // Each block names its language for screen readers.
    expect(mail.html.indexOf('lang="ro"')).toBeLessThan(mail.html.indexOf('lang="en"'))
    // The logo comes from the site itself.
    expect(mail.html).toContain('src="https://pp.test/apple-touch-icon.png"')
  })

  it('names a quiz without a title in both languages', () => {
    const blank = quizDeletedMail('ana@example.com', 'Ana', '', 'Spam', 'https://pp.test')
    expect(blank.text).toContain('Quiz fără titlu')
    expect(blank.text).toContain('Untitled quiz')
  })

  it('escapes what the admin and the owner typed in the HTML part', () => {
    const risky = quizDeletedMail('ana@example.com', '<b>Ana</b>', '<i>Quiz</i>', '<script>alert("x")</script>', 'https://pp.test')
    expect(risky.html).not.toContain('<script>')
    expect(risky.html).not.toContain('<b>Ana</b>')
    expect(risky.html).not.toContain('<i>Quiz</i>')
    expect(risky.html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;')
    // The text part is plain text: nothing to escape there.
    expect(risky.text).toContain('<script>alert("x")</script>')
  })
})

describe('accountDeletedMail (D-035)', () => {
  const mail = accountDeletedMail('ana@example.com', 'Ana', 'Posted only advertising.', 'https://pp.test')

  it('is written in Romanian first and English second, in one message, with the reason', () => {
    expect(mail.to).toBe('ana@example.com')
    expect(mail.subject).toBe('Contul tău PingPint a fost șters · Your PingPint account was deleted')
    for (const part of [mail.text, mail.html]) {
      expect(part.indexOf('Salut, Ana')).toBeGreaterThanOrEqual(0)
      expect(part.indexOf('Salut, Ana')).toBeLessThan(part.indexOf('Hi Ana'))
      expect(part.indexOf('Motiv')).toBeLessThan(part.indexOf('Reason'))
      expect(part).toContain('Posted only advertising.')
    }
    expect(mail.text).toContain('Contul tău PingPint')
    expect(mail.text).toContain('Your PingPint account')
    expect(mail.html.indexOf('lang="ro"')).toBeLessThan(mail.html.indexOf('lang="en"'))
    expect(mail.html).toContain('src="https://pp.test/apple-touch-icon.png"')
  })

  it('escapes what the admin and the user typed in the HTML part', () => {
    const risky = accountDeletedMail('ana@example.com', '<b>Ana</b>', '<script>alert("x")</script>', 'https://pp.test')
    expect(risky.html).not.toContain('<script>')
    expect(risky.html).not.toContain('<b>Ana</b>')
    expect(risky.html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;')
    expect(risky.text).toContain('<script>alert("x")</script>')
  })
})
