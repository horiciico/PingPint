import { afterEach, describe, expect, it, vi } from 'vitest'

const nodemailer = vi.hoisted(() => ({ sendMail: vi.fn(), createTransport: vi.fn() }))
vi.mock('nodemailer', () => ({ default: { createTransport: nodemailer.createTransport } }))

const { noMailer, smtpMailer, verificationMail } = await import('./mail.js')

describe('verificationMail', () => {
  const mail = verificationMail('ana@example.com', 'Ana', 'https://pp.test/verify?token=abc')

  it('goes to the new account and holds the link in text and HTML', () => {
    expect(mail.to).toBe('ana@example.com')
    expect(mail.text).toContain('https://pp.test/verify?token=abc')
    expect(mail.html).toContain('href="https://pp.test/verify?token=abc"')
  })

  it('is written in English and Romanian, and says the link works for 1 hour', () => {
    expect(mail.subject).toMatch(/confirm/i)
    expect(mail.subject).toMatch(/confirmă/i)
    for (const body of [mail.text, mail.html]) {
      expect(body).toMatch(/1 hour/)
      expect(body).toMatch(/1 oră/)
    }
  })

  it('escapes the name in the HTML', () => {
    const html = verificationMail('x@example.com', '<b>Ana</b> & co', 'https://pp.test/verify?token=abc').html
    expect(html).toContain('&lt;b&gt;Ana&lt;/b&gt; &amp; co')
    expect(html).not.toContain('<b>Ana</b>')
  })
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
    await expect(noMailer(verificationMail('a@b.c', 'A', 'l'))).rejects.toThrow('Mail is not configured')
  })
})
