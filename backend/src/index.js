import { buildContainer } from './container.js'
import { createServer } from './server.js'
import { createLogger, logBanner } from './utils/logger.js'

const log = createLogger('App')

async function waitForDb(prisma, retries = 10, delayMs = 2000) {
  for (let i = 1; i <= retries; i++) {
    try {
      await prisma.$connect()
      return
    } catch {
      if (i === retries) throw new Error(`PostgreSQL not reachable after ${retries} attempts`)
      log.warn(`Waiting for PostgreSQL...`, { attempt: `${i}/${retries}`, retryIn: `${delayMs}ms` })
      await new Promise(r => setTimeout(r, delayMs))
    }
  }
}

async function main() {
  const container = buildContainer()
  const { config, prisma, qdrant } = container.cradle

  log.info('Connecting to PostgreSQL', { url: config.databaseUrl.replace(/:\/\/.*@/, '://***@') })
  await waitForDb(prisma)
  log.info('PostgreSQL connected')

  log.info('Initializing Qdrant')
  await qdrant.ensureCollection()

  const app = createServer(container)

  app.listen(config.port, () => {
    logBanner(config.port)
    log.info('Server ready', { port: config.port })
  })

  process.on('SIGTERM', async () => {
    log.info('SIGTERM received — shutting down')
    await prisma.$disconnect()
    process.exit(0)
  })
}

main().catch(err => {
  createLogger('App').error('Startup failed', { message: err.message })
  process.exit(1)
})
