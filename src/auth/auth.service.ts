import { Injectable, Logger, OnModuleInit, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import * as bcrypt from 'bcryptjs'
import { randomBytes, randomUUID } from 'node:crypto'

import { StorageService } from '../storage/storage.service'
import type { JwtPayload } from './jwt-auth.guard'

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name)

  constructor(
    private readonly storage: StorageService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    await this.ensureSeedAdmin()
  }

  private async ensureSeedAdmin() {
    const db = await this.storage.ensureReady()
    const email = (this.config.get<string>('ADMIN_EMAIL') || 'admin@deepkala.art').trim().toLowerCase()
    const name = (this.config.get<string>('ADMIN_NAME') || 'Deepti Bhatnagar').trim()
    const configuredPassword = this.config.get<string>('ADMIN_PASSWORD')
    const resetFlag = (this.config.get<string>('RESET_ADMIN_PASSWORD') || '').toLowerCase() === 'true'
    const isProd = this.config.get<string>('NODE_ENV') === 'production'

    const existing = db.admins.find((a) => a.email.toLowerCase() === email)
    if (existing) {
      if (resetFlag && configuredPassword) {
        const nextHash = await bcrypt.hash(configuredPassword, 10)
        this.storage.update((state) => {
          const target = state.admins.find((a) => a.email.toLowerCase() === email)
          if (target) {
            target.passwordHash = nextHash
            target.name = name
          }
        })
        this.logger.warn(`Reset admin password for ${email} from ADMIN_PASSWORD env var. Remove RESET_ADMIN_PASSWORD after login.`)
      }
      return
    }

    if (db.admins.length > 0 && !configuredPassword) return

    if (isProd && !configuredPassword) {
      throw new Error('ADMIN_PASSWORD must be set in production to bootstrap the admin account.')
    }

    const password = configuredPassword || randomBytes(12).toString('base64url')
    const passwordHash = bcrypt.hashSync(password, 10)

    this.storage.update((state) => {
      state.admins.push({
        id: randomUUID(),
        name,
        email,
        role: 'admin',
        passwordHash,
        createdAt: new Date().toISOString(),
      })
    })

    if (!configuredPassword) {
      this.logger.warn(
        `No ADMIN_PASSWORD set. Bootstrapped dev admin ${email} with generated password: ${password}`,
      )
    } else {
      this.logger.log(`Seeded initial admin account: ${email}`)
    }
  }

  async login(email: string, password: string) {
    const normalized = email.trim().toLowerCase()
    const db = this.storage.read()
    const admin = db.admins.find((a) => a.email.toLowerCase() === normalized)
    if (!admin) {
      throw new UnauthorizedException('Invalid email or password.')
    }
    const valid = await bcrypt.compare(password, admin.passwordHash)
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password.')
    }
    const payload: JwtPayload = {
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    }
    const accessToken = await this.jwt.signAsync(payload)
    return {
      accessToken,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
    }
  }

  getProfile(userId: string) {
    const admin = this.storage.read().admins.find((a) => a.id === userId)
    if (!admin) throw new UnauthorizedException('Admin account not found.')
    return {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      createdAt: admin.createdAt,
    }
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const admin = this.storage.read().admins.find((a) => a.id === userId)
    if (!admin) throw new UnauthorizedException('Admin account not found.')
    const valid = await bcrypt.compare(currentPassword, admin.passwordHash)
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect.')
    }
    const nextHash = await bcrypt.hash(newPassword, 10)
    this.storage.update((db) => {
      const target = db.admins.find((a) => a.id === userId)
      if (target) target.passwordHash = nextHash
    })
    return { ok: true }
  }
}
