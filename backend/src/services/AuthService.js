import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { createLogger } from '../utils/logger.js'

const log = createLogger('AuthService')

export class AuthService {
  constructor({ userRepository, config }) {
    this._users = userRepository
    this._config = config
  }

  async signup(email, password) {
    log.info('Signup attempt', { email })
    const existing = await this._users.findByEmail(email)
    if (existing) {
      log.warn('Signup rejected — email already registered', { email })
      const err = new Error('Email already registered')
      err.status = 409
      throw err
    }

    const hashedPassword = await bcrypt.hash(password, 10)
    const user = await this._users.create({ email, hashedPassword })
    const accessToken = this._signToken(user.id)

    log.info('User created', { userId: user.id, email })
    return { accessToken, userId: user.id }
  }

  async login(email, password) {
    log.info('Login attempt', { email })
    const user = await this._users.findByEmail(email)
    if (!user) {
      log.warn('Login failed — user not found', { email })
      const err = new Error('Invalid credentials')
      err.status = 401
      throw err
    }

    const valid = await bcrypt.compare(password, user.hashedPassword)
    if (!valid) {
      log.warn('Login failed — wrong password', { email })
      const err = new Error('Invalid credentials')
      err.status = 401
      throw err
    }

    const accessToken = this._signToken(user.id)
    log.info('Login successful', { userId: user.id, email })
    return { accessToken, userId: user.id }
  }

  verifyToken(token) {
    try {
      const payload = jwt.verify(token, this._config.jwt.secret)
      log.debug('Token verified', { userId: payload.sub })
      return payload
    } catch {
      log.warn('Token verification failed')
      const err = new Error('Invalid or expired token')
      err.status = 401
      throw err
    }
  }

  _signToken(userId) {
    return jwt.sign({ sub: userId }, this._config.jwt.secret, {
      expiresIn: this._config.jwt.expiresIn,
    })
  }
}
