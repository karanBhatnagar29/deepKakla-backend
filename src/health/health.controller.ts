import { Controller, Get } from '@nestjs/common'
import { InjectConnection } from '@nestjs/mongoose'
import type { Connection } from 'mongoose'

import { StorageService } from '../storage/storage.service'

const STATES = ['disconnected', 'connected', 'connecting', 'disconnecting']

@Controller('health')
export class HealthController {
  constructor(
    private readonly storage: StorageService,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  @Get()
  check() {
    const db = this.storage.read()
    const dbState = STATES[this.connection.readyState] ?? 'unknown'
    return {
      status: this.connection.readyState === 1 ? 'ok' : 'degraded',
      service: 'deepkala-backend',
      database: dbState,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      updatedAt: db.updatedAt,
      counts: {
        products: db.cms.products.length,
        activeProducts: db.cms.products.filter((p) => p.active).length,
        categories: db.cms.categories.length,
        artists: db.cms.artists.length,
        inquiries: db.inquiries.length,
        commissions: db.commissions.length,
      },
    }
  }
}
