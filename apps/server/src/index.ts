import { buildApp } from './app.js'
import { smtpMailer } from './auth/mail.js'

const { app } = buildApp({ logger: true, mailer: smtpMailer(process.env) })

// Docker stops a container with SIGTERM: close cleanly instead of being killed.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    app.close().then(() => process.exit(0), () => process.exit(1))
  })
}

await app.listen({
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 3000),
})
