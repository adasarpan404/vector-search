import { randomUUID } from 'crypto'
import { requestContext, createLogger } from '../utils/logger.js'

const log = createLogger('HTTP')

const STATUS_COLOR = {
  2: '\x1b[32m', // green
  3: '\x1b[36m', // cyan
  4: '\x1b[33m', // yellow
  5: '\x1b[31m', // red
}

const METHOD_COLOR = {
  GET:    '\x1b[32m',
  POST:   '\x1b[34m',
  PUT:    '\x1b[33m',
  PATCH:  '\x1b[33m',
  DELETE: '\x1b[31m',
}

export function requestLogger(req, res, next) {
  const reqId = `req_${randomUUID().slice(0, 8)}`
  const start = Date.now()

  req.reqId = reqId
  res.setHeader('X-Request-Id', reqId)

  requestContext.run({ reqId }, () => {
    const methodColor = METHOD_COLOR[req.method] || '\x1b[37m'
    log.info(
      `${methodColor}${req.method}\x1b[0m ${req.path}`,
      { ip: req.ip?.replace('::ffff:', '') }
    )

    res.on('finish', () => {
      const ms = Date.now() - start
      const statusColor = STATUS_COLOR[Math.floor(res.statusCode / 100)] || '\x1b[37m'
      const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'

      requestContext.run({ reqId }, () => {
        log[level](
          `${methodColor}${req.method}\x1b[0m ${req.path} → ${statusColor}${res.statusCode}\x1b[0m`,
          { ms: `${ms}ms`, size: res.getHeader('content-length') || '-' }
        )
      })
    })

    next()
  })
}
