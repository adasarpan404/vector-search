import { AsyncLocalStorage } from 'async_hooks'

// Carries the current request ID across async boundaries
export const requestContext = new AsyncLocalStorage()

const RESET  = '\x1b[0m'
const BOLD   = '\x1b[1m'
const DIM    = '\x1b[2m'
const RED    = '\x1b[31m'
const GREEN  = '\x1b[32m'
const YELLOW = '\x1b[33m'
const BLUE   = '\x1b[34m'
const CYAN   = '\x1b[36m'
const WHITE  = '\x1b[37m'
const GRAY   = '\x1b[90m'

const LEVEL_CONFIG = {
  debug: { label: 'DEBUG', color: GRAY   },
  info:  { label: 'INFO ', color: GREEN  },
  warn:  { label: 'WARN ', color: YELLOW },
  error: { label: 'ERROR', color: RED    },
}

const COMPONENT_COLORS = [CYAN, BLUE, '\x1b[35m', '\x1b[33m', '\x1b[32m']
const componentColorMap = new Map()
let colorIndex = 0

function getComponentColor(name) {
  if (!componentColorMap.has(name)) {
    componentColorMap.set(name, COMPONENT_COLORS[colorIndex++ % COMPONENT_COLORS.length])
  }
  return componentColorMap.get(name)
}

function timestamp() {
  return new Date().toISOString().replace('T', ' ').slice(0, 23)
}

function formatKv(data) {
  if (!data || typeof data !== 'object') return ''
  return Object.entries(data)
    .map(([k, v]) => `${GRAY}${k}${RESET}=${BOLD}${v}${RESET}`)
    .join('  ')
}

function write(component, level, message, data) {
  const cfg = LEVEL_CONFIG[level]
  const reqId = requestContext.getStore()?.reqId
  const componentColor = getComponentColor(component)

  const parts = [
    `${GRAY}${timestamp()}${RESET}`,
    `${cfg.color}${BOLD}${cfg.label}${RESET}`,
    `${componentColor}[${component}]${RESET}`,
  ]

  if (reqId) parts.push(`${DIM}${reqId}${RESET}`)

  parts.push(message)
  if (data) parts.push(formatKv(data))

  const line = parts.join(' ')
  if (level === 'error') {
    process.stderr.write(line + '\n')
  } else {
    process.stdout.write(line + '\n')
  }
}

export function createLogger(component) {
  return {
    debug: (msg, data) => write(component, 'debug', msg, data),
    info:  (msg, data) => write(component, 'info',  msg, data),
    warn:  (msg, data) => write(component, 'warn',  msg, data),
    error: (msg, data) => write(component, 'error', msg, data),
  }
}

// Pretty-print the banner on startup
export function logBanner(port) {
  process.stdout.write(`
${BOLD}${CYAN}  ██████╗  █████╗  ██████╗ ${RESET}
${BOLD}${CYAN}  ██╔══██╗██╔══██╗██╔════╝ ${RESET}
${BOLD}${CYAN}  ██████╔╝███████║██║  ███╗ ${RESET}
${BOLD}${CYAN}  ██╔══██╗██╔══██║██║   ██║ ${RESET}
${BOLD}${CYAN}  ██║  ██║██║  ██║╚██████╔╝ ${RESET}
${BOLD}${CYAN}  ╚═╝  ╚═╝╚═╝  ╚═╝ ╚═════╝  ${GRAY}RAG API${RESET}

  ${GRAY}port${RESET}     ${BOLD}${port}${RESET}
  ${GRAY}env${RESET}      ${BOLD}${process.env.NODE_ENV || 'development'}${RESET}
  ${GRAY}pid${RESET}      ${BOLD}${process.pid}${RESET}

`)
}
