import pdf from 'pdf-parse/lib/pdf-parse.js'
import mammoth from 'mammoth'
import { v4 as uuidv4 } from 'uuid'
import { splitText } from '../utils/textSplitter.js'
import { createLogger } from '../utils/logger.js'
import path from 'path'

const log = createLogger('IngestionService')

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.txt', '.docx'])

export class IngestionService {
  constructor({ fileRepository, qdrant, gemini, config }) {
    this._files = fileRepository
    this._qdrant = qdrant
    this._gemini = gemini
    this._config = config
  }

  async ingestFile(file, userId) {
    const ext = path.extname(file.originalname).toLowerCase()
    log.info('Ingest started', { filename: file.originalname, ext, sizeBytes: file.size, userId })

    if (!ALLOWED_EXTENSIONS.has(ext)) {
      log.warn('Unsupported file type rejected', { ext, filename: file.originalname })
      const err = new Error(`Unsupported file type: ${ext}. Allowed: .pdf, .txt, .docx`)
      err.status = 400
      throw err
    }

    const maxBytes = this._config.upload.maxMb * 1024 * 1024
    if (file.size > maxBytes) {
      log.warn('File too large', { sizeBytes: file.size, maxBytes })
      const err = new Error(`File exceeds ${this._config.upload.maxMb}MB limit`)
      err.status = 400
      throw err
    }

    log.debug('Extracting text', { ext, filename: file.originalname })
    const rawText = await this._extractText(file.buffer, ext)
    log.info('Text extracted', { chars: rawText.length, filename: file.originalname })

    if (!rawText.trim()) {
      log.warn('No text extracted from file', { filename: file.originalname })
      const err = new Error('Could not extract text from file')
      err.status = 422
      throw err
    }

    const { chunkSize, chunkOverlap } = this._config.rag
    const chunks = splitText(rawText, chunkSize, chunkOverlap)
    log.info('Text chunked', { chunks: chunks.length, chunkSize, chunkOverlap })

    const fileId = uuidv4()
    const points = []

    for (let i = 0; i < chunks.length; i++) {
      log.debug('Embedding chunk', { index: i + 1, total: chunks.length, chars: chunks[i].length })
      const vector = await this._gemini.embedText(chunks[i])
      points.push({
        id: uuidv4(),
        vector,
        payload: {
          userId,
          fileId,
          filename: file.originalname,
          chunkIndex: i,
          text: chunks[i],
        },
      })

      if (i > 0 && i % 10 === 0) {
        log.debug('Rate-limit pause', { after: i })
        await new Promise(r => setTimeout(r, 100))
      }
    }

    log.info('Upserting to Qdrant', { fileId, points: points.length })
    await this._qdrant.upsert(points)

    log.info('Saving file metadata to DB', { fileId, filename: file.originalname })
    await this._files.create({
      id: fileId,
      userId,
      filename: file.originalname,
      fileSizeBytes: file.size,
      chunkCount: chunks.length,
    })

    log.info('Ingest complete', { fileId, filename: file.originalname, chunks: chunks.length })
    return { fileId, filename: file.originalname, chunkCount: chunks.length, status: 'ingested' }
  }

  async deleteFile(fileId, userId) {
    log.info('Delete file requested', { fileId, userId })
    const record = await this._files.findOne(fileId, userId)
    if (!record) {
      log.warn('File not found for deletion', { fileId, userId })
      const err = new Error('File not found')
      err.status = 404
      throw err
    }

    await this._qdrant.deleteByFileId(fileId, userId)
    await this._files.delete(fileId, userId)
    log.info('File deleted', { fileId, filename: record.filename })
  }

  async listFiles(userId) {
    log.debug('Listing files', { userId })
    const files = await this._files.findAllByUser(userId)
    log.debug('Files listed', { userId, count: files.length })
    return files
  }

  async _extractText(buffer, ext) {
    if (ext === '.pdf') {
      const data = await pdf(buffer)
      return data.text
    }
    if (ext === '.docx') {
      const result = await mammoth.extractRawText({ buffer })
      return result.value
    }
    return buffer.toString('utf-8')
  }
}
