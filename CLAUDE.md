# vector-search — RAG Document Q&A

A Retrieval-Augmented Generation (RAG) system that lets users upload documents and ask questions answered from their content. Built with Node.js/Express, Qdrant vector DB, PostgreSQL, and the Google Gemini API.

## Architecture Overview

```
Frontend (Vite SPA)
       │
       ▼
Backend (Express API)
       │
       ├─► PostgreSQL (via Prisma) — user accounts + file metadata
       ├─► Qdrant                  — vector embeddings
       └─► Gemini API              — embeddings + answer generation
```

The backend uses **Awilix** for dependency injection. Every class receives its dependencies through constructor destructuring. The DI container is built in [backend/src/container.js](backend/src/container.js) and passed into `createServer`.

## Request Flows

### Ingestion (file upload)
```
POST /files/upload
  → IngestionService.ingestFile()
      1. Validate extension (.pdf / .txt / .docx) and size (≤ UPLOAD_MAX_MB)
      2. Extract raw text   — pdf-parse for PDF, mammoth for DOCX, utf-8 for TXT
      3. Chunk text         — recursive separator splitter (textSplitter.js)
                              default: 512-char chunks, 64-char overlap
      4. Embed each chunk   — GeminiClient.embedText() → gemini-embedding-001
                              taskType: RETRIEVAL_DOCUMENT
      5. Upsert to Qdrant   — points carry {userId, fileId, filename, chunkIndex, text}
      6. Save metadata      — PostgreSQL FileMetadata row (id = fileId UUID)
  ← { fileId, filename, chunkCount, status }
```

### Query (RAG)
```
POST /query  { question, fileIds? }
  → QueryService.query()
      1. Embed question     — GeminiClient.embedQuery() → taskType: RETRIEVAL_QUERY
      2. Search Qdrant      — cosine similarity, filtered by userId (+ optional fileIds)
                              top-K = TOP_K (default 5), threshold = SIMILARITY_THRESHOLD (0.65)
      3. Build context      — numbered chunks with filename and chunkIndex headers
      4. Call LLM           — GeminiClient.generateAnswer(SYSTEM_PROMPT, contextBlock + question)
                              model: gemini-3.1-flash-lite
      5. Extract sources    — { filename, chunkIndex, score, excerpt (200 chars) }
  ← { answer, sources[], chunksUsed }
```
If Qdrant returns zero results above the threshold, the LLM is never called and a fixed "not enough information" string is returned.

### Auth
```
POST /auth/signup   → bcrypt(password, cost=10) → JWT (sub=userId, exp=JWT_EXPIRES_IN)
POST /auth/login    → bcrypt.compare → JWT
GET  /auth/me       → verify token → return { userId, email, createdAt }
```
All `/files` and `/query` routes are protected by `createAuthMiddleware`, which verifies the Bearer token and attaches `req.user`.

## Key Source Files

| File | Role |
|---|---|
| [backend/src/config.js](backend/src/config.js) | Loads `.env`, validates required vars, exports typed config object |
| [backend/src/container.js](backend/src/container.js) | Awilix DI wiring — all singletons registered here |
| [backend/src/index.js](backend/src/index.js) | Entry point: wait-for-db retry loop, ensureCollection, start HTTP server |
| [backend/src/server.js](backend/src/server.js) | Express factory: middleware stack, `/health`, route mount |
| [backend/src/clients/GeminiClient.js](backend/src/clients/GeminiClient.js) | Wraps `@google/generative-ai` — embedText, embedQuery, generateAnswer |
| [backend/src/clients/QdrantClient.js](backend/src/clients/QdrantClient.js) | Wraps `@qdrant/js-client-rest` — ensureCollection, upsert, search, deleteByFileId |
| [backend/src/services/IngestionService.js](backend/src/services/IngestionService.js) | Orchestrates the full ingest pipeline |
| [backend/src/services/QueryService.js](backend/src/services/QueryService.js) | Orchestrates the full RAG query pipeline |
| [backend/src/services/AuthService.js](backend/src/services/AuthService.js) | signup / login / verifyToken |
| [backend/src/utils/textSplitter.js](backend/src/utils/textSplitter.js) | Recursive separator chunker (mirrors LangChain's RecursiveCharacterTextSplitter) |
| [backend/prisma/schema.prisma](backend/prisma/schema.prisma) | `User` + `FileMetadata` models |

## Qdrant Collection

- **Name**: `documents` (override with `QDRANT_COLLECTION`)
- **Vector size**: 3072 (gemini-embedding-001 output dimension)
- **Distance metric**: Cosine
- **Payload indexes**: `userId` (keyword), `fileId` (keyword) — indexed for fast filtered search

Every point payload: `{ userId, fileId, filename, chunkIndex, text }`. Ownership is enforced at query/delete time by always filtering on `userId`.

## Infrastructure

All services run in Docker via [docker-compose.yml](docker-compose.yml):

| Service | Image | Port |
|---|---|---|
| `postgres` | postgres:16-alpine | 5433 → 5432 |
| `qdrant` | qdrant/qdrant:latest | 6333, 6334 |
| `backend` | ./backend/Dockerfile | 8000 |
| `frontend` | ./frontend/Dockerfile | 3000 → 80 |

Backend waits for Postgres health before starting. Postgres and Qdrant data are persisted in named Docker volumes.

## Environment Variables

Copy `.env.example` to both `.env` and `backend/.env` and fill in values:

| Var | Default | Notes |
|---|---|---|
| `GEMINI_API_KEY` | — | **Required** |
| `DATABASE_URL` | — | **Required** (full postgres URL) |
| `JWT_SECRET` | — | **Required** (min 32 chars) |
| `QDRANT_HOST` | `localhost` | `qdrant` inside Docker |
| `QDRANT_PORT` | `6333` | |
| `QDRANT_COLLECTION` | `documents` | |
| `JWT_EXPIRES_IN` | `24h` | |
| `UPLOAD_MAX_MB` | `20` | |
| `CHUNK_SIZE` | `512` | chars per chunk |
| `CHUNK_OVERLAP` | `64` | overlap chars between chunks |
| `TOP_K` | `5` | chunks retrieved per query |
| `SIMILARITY_THRESHOLD` | `0.65` | cosine score cutoff |

## Development

```bash
# Start infra + run backend in dev mode (auto-restart)
cd backend && npm run dev

# Run DB migrations
cd backend && npm run migrate:dev

# Full stack via Docker
docker compose up --build
```

## Text Chunking Algorithm

`splitText` in [textSplitter.js](backend/src/utils/textSplitter.js) works recursively:

1. Try splitting on `\n\n`, then `\n`, then `. `, then ` `, then character boundaries.
2. Greedily accumulate splits until a chunk would exceed `chunkSize`.
3. When it would exceed, flush the current accumulator and start fresh.
4. After all chunks are produced, stitch overlap: each chunk[i] gets the last `chunkOverlap` chars of chunk[i-1] prepended (unless it already starts with them).

This keeps semantic boundaries (paragraphs > lines > sentences > words) intact before falling back to hard character cuts.
