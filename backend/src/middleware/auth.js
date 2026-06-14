export function createAuthMiddleware({ authService, userRepository }) {
  return async (req, res, next) => {
    const header = req.headers['authorization']
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or invalid Authorization header' })
    }

    const token = header.slice(7)

    try {
      const payload = authService.verifyToken(token)
      const user = await userRepository.findById(payload.sub)
      if (!user) {
        return res.status(401).json({ error: 'User not found' })
      }
      req.user = user
      next()
    } catch (err) {
      return res.status(err.status || 401).json({ error: err.message })
    }
  }
}
