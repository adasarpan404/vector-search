import { createLogger } from '../utils/logger.js'

const log = createLogger('QueryService')

const NO_INFO_RESPONSE = "I don't have enough information in the provided documents to answer this question."

const SYSTEM_PROMPT = `You are a precise document assistant. Your sole purpose is to answer questions based ONLY on the context passages provided below.

STRICT RULES:
1. Base your answer EXCLUSIVELY on the provided context passages. Do not use any external knowledge, prior training data, or assumptions.
2. If the context does not contain enough information to answer the question, respond EXACTLY with: "${NO_INFO_RESPONSE}"
3. Never speculate, infer beyond what is written, or fill gaps with general knowledge.
4. Do NOT include any source references, citations, chunk numbers, or file names inside your answer. Sources are shown separately.
5. Write in clear, plain language. Use bullet points or numbered lists where appropriate to improve readability.
6. Keep your answer concise and factual.`

export class QueryService {
  constructor({ qdrant, gemini, config }) {
    this._qdrant = qdrant
    this._gemini = gemini
    this._config = config
  }

  async query(question, userId, fileIds) {
    log.info('Query received', { userId, questionChars: question.length, fileFilter: fileIds?.length ?? 0 })

    log.debug('Embedding query')
    const queryVector = await this._gemini.embedQuery(question)

    log.debug('Searching Qdrant', { topK: this._config.rag.topK, threshold: this._config.rag.similarityThreshold })
    const results = await this._qdrant.search({
      vector: queryVector,
      userId,
      fileIds: fileIds || [],
      limit: this._config.rag.topK,
      scoreThreshold: this._config.rag.similarityThreshold,
    })

    if (!results || results.length === 0) {
      log.warn('No relevant chunks found — skipping LLM call', { userId, question: question.slice(0, 60) })
      return { answer: NO_INFO_RESPONSE, sources: [], chunksUsed: 0 }
    }

    log.info('Chunks retrieved', { count: results.length, topScore: results[0].score.toFixed(3) })

    const contextBlock = results
      .map((r, i) => `[Chunk ${i + 1} | File: ${r.payload.filename} | Chunk Index: ${r.payload.chunkIndex}]\n${r.payload.text}`)
      .join('\n\n---\n\n')

    const userMessage = `CONTEXT PASSAGES:\n${contextBlock}\n\n---\n\nUSER QUESTION: ${question}`

    log.debug('Calling LLM', { contextChars: contextBlock.length })
    const answer = await this._gemini.generateAnswer(SYSTEM_PROMPT, userMessage)

    const sources = results.map(r => ({
      filename: r.payload.filename,
      chunkIndex: r.payload.chunkIndex,
      score: r.score,
      excerpt: r.payload.text.slice(0, 200),
    }))

    log.info('Query complete', { chunksUsed: results.length, answerChars: answer.length })
    return { answer, sources, chunksUsed: results.length }
  }
}
