import { createContainer, asClass, asValue, Lifetime } from 'awilix'
import { PrismaClient } from '@prisma/client'
import config from './config.js'
import { GeminiClient } from './clients/GeminiClient.js'
import { QdrantClient } from './clients/QdrantClient.js'
import { UserRepository } from './repositories/UserRepository.js'
import { FileRepository } from './repositories/FileRepository.js'
import { AuthService } from './services/AuthService.js'
import { IngestionService } from './services/IngestionService.js'
import { QueryService } from './services/QueryService.js'

export function buildContainer() {
  const container = createContainer()
  const prisma = new PrismaClient()

  container.register({
    // Primitive values
    config: asValue(config),
    prisma: asValue(prisma),

    // Infrastructure clients
    gemini: asClass(GeminiClient, { lifetime: Lifetime.SINGLETON }),
    qdrant: asClass(QdrantClient, { lifetime: Lifetime.SINGLETON }),

    // Repositories
    userRepository: asClass(UserRepository, { lifetime: Lifetime.SINGLETON }),
    fileRepository: asClass(FileRepository, { lifetime: Lifetime.SINGLETON }),

    // Services
    authService: asClass(AuthService, { lifetime: Lifetime.SINGLETON }),
    ingestionService: asClass(IngestionService, { lifetime: Lifetime.SINGLETON }),
    queryService: asClass(QueryService, { lifetime: Lifetime.SINGLETON }),
  })

  return container
}
