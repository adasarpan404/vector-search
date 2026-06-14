import { Router } from 'express'

export function createQueryRouter({ queryService, authMiddleware }) {
  const router = Router()

  router.post('/', authMiddleware, async (req, res, next) => {
    try {
      const { question, fileIds } = req.body
      if (!question || typeof question !== 'string' || !question.trim()) {
        return res.status(400).json({ error: 'question is required' })
      }
      const result = await queryService.query(question.trim(), req.user.id, fileIds)
      res.json(result)
    } catch (err) {
      next(err)
    }
  })

  return router
}
