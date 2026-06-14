import { createLogger } from '../utils/logger.js'

const log = createLogger('ErrorHandler')

export function errorHandler(err, req, res, next) {
  const status = err.status || 500

  if (status >= 500) {
    log.error('Unhandled error', { status, method: req.method, path: req.path, message: err.message, stack: err.stack?.split('\n')[1]?.trim() })
  } else {
    log.warn('Client error', { status, method: req.method, path: req.path, message: err.message })
  }

  const message = status < 500 ? err.message : 'Internal server error'
  res.status(status).json({ error: message })
}
