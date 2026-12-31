import { Global, Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'

import { AdminSchema, CmsSchema, CommissionSchema, InquirySchema, MediaSchema } from './schemas'
import { StorageService } from './storage.service'

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Cms', schema: CmsSchema },
      { name: 'Admin', schema: AdminSchema },
      { name: 'Inquiry', schema: InquirySchema },
      { name: 'Commission', schema: CommissionSchema },
      { name: 'Media', schema: MediaSchema },
    ]),
  ],
  providers: [StorageService],
  exports: [StorageService, MongooseModule],
})
export class StorageModule {}
