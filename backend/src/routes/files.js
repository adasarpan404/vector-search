import { Router } from 'express'
import multer from 'multer'

export function createFilesRouter({ ingestionService, authMiddleware, config }) {
  const router = Router()

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.upload.maxMb * 1024 * 1024 },
  })

  router.post('/upload', authMiddleware, upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' })
      }
      const result = await ingestionService.ingestFile(req.file, req.user.id)
      res.status(201).json(result)
    } catch (err) {
      next(err)
    }
  })

  router.get('/', authMiddleware, async (req, res, next) => {
    try {
      const files = await ingestionService.listFiles(req.user.id)
      res.json(files)
    } catch (err) {
      next(err)
    }
  })

  router.delete('/:fileId', authMiddleware, async (req, res, next) => {
    try {
      await ingestionService.deleteFile(req.params.fileId, req.user.id)
      res.json({ deleted: true, fileId: req.params.fileId })
    } catch (err) {
      next(err)
    }
  })

  return router
}
