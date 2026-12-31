import { Logger, ValidationPipe } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { json, urlencoded } from 'express'
import helmet from 'helmet'

import { AppModule } from './app.module'

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  const config = app.get(ConfigService)
  const logger = new Logger('Bootstrap')

  // Security headers (allow cross-origin image loading for /api/uploads/:id)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  )

  // Allow up to 8 MB JSON body for base64 image uploads & preserve rawBody for Razorpay webhook HMAC verification
  app.use(
    json({
      limit: '8mb',
      verify: (req: Express.Request & { rawBody?: Buffer }, _res, buf) => {
        if (buf?.length) {
          req.rawBody = Buffer.from(buf)
        }
      },
    }),
  )
  app.use(urlencoded({ extended: true, limit: '8mb' }))

  // CORS
  const rawOrigins = config.get<string>('CORS_ORIGIN') || 'http://localhost:3000'
  const origins = rawOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
  app.enableCors({
    origin: origins.length === 1 && origins[0] === '*' ? true : origins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Razorpay-Signature'],
  })

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  )

  app.setGlobalPrefix('api')
  app.enableShutdownHooks()

  const port = Number(config.get<string>('PORT') || 4000)
  await app.listen(port, '0.0.0.0')
  logger.log(`DeepKala NestJS API running on http://0.0.0.0:${port}/api`)
  logger.log(`CORS allowed origins: ${origins.join(', ')}`)
}

bootstrap().catch((err) => {
  console.error('Failed to start DeepKala backend:', err)
  process.exit(1)
})
