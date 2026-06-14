export class FileRepository {
  constructor({ prisma }) {
    this._prisma = prisma
  }

  async create({ id, userId, filename, fileSizeBytes, chunkCount }) {
    return this._prisma.fileMetadata.create({
      data: { id, userId, filename, fileSizeBytes, chunkCount },
    })
  }

  async findAllByUser(userId) {
    return this._prisma.fileMetadata.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, filename: true, fileSizeBytes: true, chunkCount: true, createdAt: true },
    })
  }

  async findOne(id, userId) {
    return this._prisma.fileMetadata.findFirst({ where: { id, userId } })
  }

  async delete(id, userId) {
    return this._prisma.fileMetadata.deleteMany({ where: { id, userId } })
  }
}
