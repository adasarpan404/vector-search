import { Router } from 'express'

export function createAuthRouter({ authService, userRepository }) {
  const router = Router()

  router.post('/signup', async (req, res, next) => {
    try {
      const { email, password } = req.body
      if (!email || !password) {
        return res.status(400).json({ error: 'email and password are required' })
      }
      if (password.length < 8) {
        return res.status(400).json({ error: 'password must be at least 8 characters' })
      }
      const result = await authService.signup(email.toLowerCase().trim(), password)
      res.status(201).json(result)
    } catch (err) {
      next(err)
    }
  })

  router.post('/login', async (req, res, next) => {
    try {
      const { email, password } = req.body
      if (!email || !password) {
        return res.status(400).json({ error: 'email and password are required' })
      }
      const result = await authService.login(email.toLowerCase().trim(), password)
      res.json(result)
    } catch (err) {
      next(err)
    }
  })

  router.get('/me', async (req, res, next) => {
    try {
      const header = req.headers['authorization']
      if (!header || !header.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' })
      }
      const payload = authService.verifyToken(header.slice(7))
      const user = await userRepository.findById(payload.sub)
      if (!user) return res.status(401).json({ error: 'User not found' })
      res.json({ userId: user.id, email: user.email, createdAt: user.createdAt })
    } catch (err) {
      next(err)
    }
  })

  return router
}
