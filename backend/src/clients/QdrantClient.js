import { QdrantClient as Qdrant } from '@qdrant/js-client-rest'
import { createLogger } from '../utils/logger.js'

const log = createLogger('Qdrant')

const VECTOR_SIZE = 3072
const DISTANCE = 'Cosine'

export class QdrantClient {
  constructor({ config }) {
    this._client = new Qdrant({
      host: config.qdrant.host,
      port: config.qdrant.port,
    })
    this._collection = config.qdrant.collection
    log.info('Client initialized', { host: config.qdrant.host, port: config.qdrant.port, collection: this._collection })
  }

  async ensureCollection() {
    log.info('Checking collection', { collection: this._collection })
    const collections = await this._client.getCollections()
    const exists = collections.collections.some(c => c.name === this._collection)

    if (exists) {
      log.info('Collection already exists', { collection: this._collection })
      return
    }

    log.info('Creating collection', { collection: this._collection, vectorSize: VECTOR_SIZE, distance: DISTANCE })
    await this._client.createCollection(this._collection, {
      vectors: { size: VECTOR_SIZE, distance: DISTANCE },
    })
    await this._client.createPayloadIndex(this._collection, {
      field_name: 'userId',
      field_schema: 'keyword',
    })
    await this._client.createPayloadIndex(this._collection, {
      field_name: 'fileId',
      field_schema: 'keyword',
    })
    log.info('Collection created with payload indexes', { collection: this._collection })
  }

  async upsert(points) {
    log.debug('Upserting vectors', { collection: this._collection, count: points.length })
    const t = Date.now()
    await this._client.upsert(this._collection, { wait: true, points })
    log.info('Vectors upserted', { collection: this._collection, count: points.length, ms: `${Date.now() - t}ms` })
  }

  async search({ vector, userId, fileIds, limit, scoreThreshold }) {
    log.debug('Searching vectors', { collection: this._collection, userId, limit, scoreThreshold, fileFilter: fileIds?.length ?? 0 })
    const t = Date.now()

    const filter = {
      must: [{ key: 'userId', match: { value: userId } }],
    }
    if (fileIds && fileIds.length > 0) {
      filter.must.push({ key: 'fileId', match: { any: fileIds } })
    }

    const results = await this._client.search(this._collection, {
      vector,
      filter,
      limit,
      score_threshold: scoreThreshold,
      with_payload: true,
    })

    log.info('Search complete', { hits: results.length, ms: `${Date.now() - t}ms`, topScore: results[0]?.score?.toFixed(3) ?? 'n/a' })
    return results
  }

  async deleteByFileId(fileId, userId) {
    log.info('Deleting vectors by fileId', { fileId, userId })
    const t = Date.now()
    await this._client.delete(this._collection, {
      wait: true,
      filter: {
        must: [
          { key: 'fileId', match: { value: fileId } },
          { key: 'userId', match: { value: userId } },
        ],
      },
    })
    log.info('Vectors deleted', { fileId, ms: `${Date.now() - t}ms` })
  }

  async healthCheck() {
    log.debug('Health check')
    const info = await this._client.getCollections()
    return !!info
  }
}
