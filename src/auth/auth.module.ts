import { Global, Logger, Module } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtModule } from '@nestjs/jwt'
import { randomBytes } from 'node:crypto'

import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { CustomerJwtAuthGuard, JwtAuthGuard } from './jwt-auth.guard'

const logger = new Logger('AuthModule')

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isProd = config.get<string>('NODE_ENV') === 'production'
        let secret = config.get<string>('JWT_SECRET')
        if (!secret) {
          if (isProd) {
            throw new Error('JWT_SECRET must be set in production.')
          }
          secret = randomBytes(32).toString('hex')
          logger.warn('No JWT_SECRET configured — using an ephemeral dev secret (tokens reset on restart).')
        }
        return {
          secret,
          signOptions: { expiresIn: (config.get<string>('JWT_EXPIRES_IN') || '7d') as `${number}d` },
        }
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, CustomerJwtAuthGuard],
  exports: [AuthService, JwtAuthGuard, CustomerJwtAuthGuard, JwtModule],
})
export class AuthModule {}
