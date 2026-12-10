import { buildApp } from './app.js'
import { smtpMailer } from './auth/mail.js'
import { cleanUp } from './auth/tokens.js'

const { app } = buildApp({ logger: true, mailer: smtpMailer(process.env) })

// Docker stops a container with SIGTERM: close cleanly instead of being killed.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    app.close().then(() => process.exit(0), () => process.exit(1))
  })
}

// Deletes old links and sign-ups never confirmed (D-027): now, then once an hour.
const cleanUpNow = () => cleanUp().catch((error: unknown) => app.log.error({ err: error }, 'Clean-up failed'))
void cleanUpNow()
const cleanUpTimer = setInterval(cleanUpNow, 60 * 60 * 1000)
app.addHook('onClose', async () => clearInterval(cleanUpTimer))

await app.listen({
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 3000),
})
