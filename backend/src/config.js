import { config as loadEnv } from 'dotenv'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
// Walk up to project root so this works whether run from backend/ or anywhere else.
// In Docker, env vars are injected by docker-compose env_file so the file won't be
// found — that's fine; dotenv silently skips missing files when passed { override: false }.
loadEnv({ path: resolve(__dirname, '../.env'), override: false })

const required = ['GEMINI_API_KEY', 'DATABASE_URL', 'JWT_SECRET']

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`)
  }
}

const config = {
  geminiApiKey: process.env.GEMINI_API_KEY,
  databaseUrl: process.env.DATABASE_URL,
  qdrant: {
    host: process.env.QDRANT_HOST || 'localhost',
    port: parseInt(process.env.QDRANT_PORT || '6333', 10),
    collection: process.env.QDRANT_COLLECTION || 'documents',
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },
  upload: {
    maxMb: parseInt(process.env.UPLOAD_MAX_MB || '20', 10),
  },
  rag: {
    chunkSize: parseInt(process.env.CHUNK_SIZE || '512', 10),
    chunkOverlap: parseInt(process.env.CHUNK_OVERLAP || '64', 10),
    topK: parseInt(process.env.TOP_K || '5', 10),
    similarityThreshold: parseFloat(process.env.SIMILARITY_THRESHOLD || '0.65'),
  },
  port: parseInt(process.env.PORT || '8000', 10),
}

export default config
