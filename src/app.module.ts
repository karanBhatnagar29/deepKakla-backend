import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { MongooseModule } from '@nestjs/mongoose'

import { AuthModule } from './auth/auth.module'
import { CmsModule } from './cms/cms.module'
import { HealthController } from './health/health.controller'
import { StorageModule } from './storage/storage.module'
import { UploadsController } from './uploads/uploads.controller'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const uri = config.get<string>('MONGODB_URI')
        if (!uri) {
          throw new Error(
            'MONGODB_URI is required. Set it in backend/.env (local) or Render Environment Variables (production).',
          )
        }
        return {
          uri,
          dbName: config.get<string>('MONGODB_DB_NAME') || 'deepkala',
          serverSelectionTimeoutMS: 10000,
        }
      },
    }),
    StorageModule,
    AuthModule,
    CmsModule,
  ],
  controllers: [HealthController, UploadsController],
})
export class AppModule {}
