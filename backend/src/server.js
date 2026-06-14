import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { mountRoutes } from './routes/index.js'
import { errorHandler } from './middleware/errorHandler.js'
import { requestLogger } from './middleware/requestLogger.js'

export function createServer(container) {
  const app = express()

  app.use(helmet())
  app.use(cors())
  app.use(express.json())
  app.use(requestLogger)

  app.get('/health', async (req, res) => {
    try {
      const { qdrant, prisma } = container.cradle
      await qdrant.healthCheck()
      await prisma.$queryRaw`SELECT 1`
      res.json({ status: 'ok', qdrant: 'ok', postgres: 'ok' })
    } catch (err) {
      res.status(503).json({ status: 'error', error: err.message })
    }
  })

  mountRoutes(app, container)
  app.use(errorHandler)

  return app
}
