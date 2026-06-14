import { createAuthRouter } from './auth.js'
import { createFilesRouter } from './files.js'
import { createQueryRouter } from './query.js'
import { createAuthMiddleware } from '../middleware/auth.js'

export function mountRoutes(app, container) {
  const { authService, ingestionService, queryService, userRepository, config } = container.cradle

  const authMiddleware = createAuthMiddleware({ authService, userRepository })

  app.use('/auth', createAuthRouter({ authService, userRepository }))
  app.use('/files', createFilesRouter({ ingestionService, authMiddleware, config }))
  app.use('/query', createQueryRouter({ queryService, authMiddleware }))
}
