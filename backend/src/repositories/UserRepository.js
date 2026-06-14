export class UserRepository {
  constructor({ prisma }) {
    this._prisma = prisma
  }

  async findByEmail(email) {
    return this._prisma.user.findUnique({ where: { email } })
  }

  async findById(id) {
    return this._prisma.user.findUnique({ where: { id } })
  }

  async create({ email, hashedPassword }) {
    return this._prisma.user.create({
      data: { email, hashedPassword },
      select: { id: true, email: true, createdAt: true },
    })
  }
}
