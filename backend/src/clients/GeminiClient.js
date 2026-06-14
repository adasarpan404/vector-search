import { GoogleGenerativeAI } from '@google/generative-ai'
import { createLogger } from '../utils/logger.js'

const log = createLogger('Gemini')

export class GeminiClient {
  constructor({ config }) {
    this._genAI = new GoogleGenerativeAI(config.geminiApiKey)
    this._embeddingModel = 'models/gemini-embedding-001'
    this._llmModel = 'gemini-3.1-flash-lite'
    log.info('Client initialized', { embeddingModel: this._embeddingModel, llmModel: this._llmModel })
  }

  async embedText(text) {
    log.debug('Embedding document chunk', { chars: text.length })
    const t = Date.now()
    const model = this._genAI.getGenerativeModel({ model: this._embeddingModel })
    const result = await model.embedContent({
      content: { parts: [{ text }] },
      taskType: 'RETRIEVAL_DOCUMENT',
    })
    log.debug('Embedding done', { ms: `${Date.now() - t}ms`, dims: result.embedding.values.length })
    return result.embedding.values
  }

  async embedQuery(text) {
    log.debug('Embedding query', { chars: text.length })
    const t = Date.now()
    const model = this._genAI.getGenerativeModel({ model: this._embeddingModel })
    const result = await model.embedContent({
      content: { parts: [{ text }] },
      taskType: 'RETRIEVAL_QUERY',
    })
    log.debug('Query embedding done', { ms: `${Date.now() - t}ms`, dims: result.embedding.values.length })
    return result.embedding.values
  }

  async generateAnswer(systemPrompt, userMessage) {
    log.info('Generating answer', { promptChars: userMessage.length })
    const t = Date.now()
    const model = this._genAI.getGenerativeModel({
      model: this._llmModel,
      systemInstruction: systemPrompt,
    })
    const result = await model.generateContent(userMessage)
    const text = result.response.text()
    log.info('Answer generated', { ms: `${Date.now() - t}ms`, responseChars: text.length })
    return text
  }
}
