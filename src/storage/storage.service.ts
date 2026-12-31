import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import type { Model } from 'mongoose'

import type { DatabaseSchema } from '../cms/cms.types'
import { DEFAULT_CMS_DATA } from '../seed/default-cms'
import type { AdminDoc, CmsDoc, CommissionDoc, InquiryDoc, MediaDoc, ReviewDoc } from './schemas'

const CMS_SINGLETON_ID = 'singleton'

/**
 * MongoDB (Mongoose) backed repository with a warm in-memory cache.
 * Auto-seeds DeepKala's default CMS document on first boot against a fresh Atlas cluster.
 * Every mutation updates cache immediately and persists asynchronously to MongoDB Atlas.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name)
  private cache: DatabaseSchema | null = null
  private readyPromise: Promise<DatabaseSchema> | null = null
  private writeChain: Promise<void> = Promise.resolve()

  constructor(
    @InjectModel('Cms') private readonly cmsModel: Model<CmsDoc>,
    @InjectModel('Admin') private readonly adminModel: Model<AdminDoc>,
    @InjectModel('Inquiry') private readonly inquiryModel: Model<InquiryDoc>,
    @InjectModel('Commission') private readonly commissionModel: Model<CommissionDoc>,
    @InjectModel('Media') private readonly mediaModel: Model<MediaDoc>,
    @InjectModel('Review') private readonly reviewModel: Model<ReviewDoc>,
  ) {}

  async onModuleInit() {
    await this.ensureReady()
  }

  ensureReady(): Promise<DatabaseSchema> {
    if (!this.readyPromise) {
      this.readyPromise = this.loadFromMongo()
    }
    return this.readyPromise
  }

  private async loadFromMongo(): Promise<DatabaseSchema> {
    const now = new Date().toISOString()

    const foundCms = await this.cmsModel.findById(CMS_SINGLETON_ID).lean().exec()
    let cmsData: DatabaseSchema['cms']
    let cmsUpdatedAt: string
    if (!foundCms) {
      cmsData = structuredClone(DEFAULT_CMS_DATA)
      cmsUpdatedAt = now
      await this.cmsModel.replaceOne(
        { _id: CMS_SINGLETON_ID },
        { _id: CMS_SINGLETON_ID, data: cmsData, updatedAt: cmsUpdatedAt },
        { upsert: true },
      )
      this.logger.log('Seeded default DeepKala CMS document into MongoDB.')
    } else {
      cmsData = (foundCms.data ?? structuredClone(DEFAULT_CMS_DATA)) as DatabaseSchema['cms']
      cmsUpdatedAt = foundCms.updatedAt ?? now
    }

    const [admins, inquiries, commissions, verifiedReviews] = await Promise.all([
      this.adminModel.find().lean().exec(),
      this.inquiryModel.find().sort({ createdAt: -1 }).lean().exec(),
      this.commissionModel.find().sort({ createdAt: -1 }).lean().exec(),
      this.reviewModel.find().lean().exec(),
    ])

    // Reconcile product ratings & review counts strictly from real verified reviews in MongoDB
    // (removes any old fake seeded ratings while preserving all manual product edits)
    const ratingMap = new Map<string, { sum: number; count: number }>()
    for (const r of verifiedReviews) {
      const entry = ratingMap.get(r.productSlug) ?? { sum: 0, count: 0 }
      entry.sum += Number(r.rating) || 0
      entry.count += 1
      ratingMap.set(r.productSlug, entry)
    }

    let ratingsChanged = false
    cmsData.products = (cmsData.products ?? []).map((p) => {
      const stats = ratingMap.get(p.slug)
      const nextCount = stats ? stats.count : 0
      const nextRating = stats ? Math.round((stats.sum / stats.count) * 10) / 10 : 0
      if (p.rating !== nextRating || p.reviewCount !== nextCount) {
        ratingsChanged = true
        return { ...p, rating: nextRating, reviewCount: nextCount }
      }
      return p
    })

    if (ratingsChanged || (cmsData.reviews?.length ?? 0) > 0 || (cmsData.testimonials?.length ?? 0) > 0) {
      cmsData.reviews = []
      cmsData.testimonials = []
      cmsUpdatedAt = now
      await this.cmsModel.replaceOne(
        { _id: CMS_SINGLETON_ID },
        { _id: CMS_SINGLETON_ID, data: cmsData, updatedAt: cmsUpdatedAt },
        { upsert: true },
      )
      this.logger.log('Cleared stale seeded reviews/ratings and reconciled strictly from deepkala_reviews.')
    }

    this.cache = {
      version: 1,
      updatedAt: cmsUpdatedAt,
      admins: admins.map(({ _id, ...rest }) => rest) as unknown as DatabaseSchema['admins'],
      cms: cmsData,
      inquiries: inquiries.map(({ _id, ...rest }) => rest) as unknown as DatabaseSchema['inquiries'],
      commissions: commissions.map(({ _id, ...rest }) => rest) as unknown as DatabaseSchema['commissions'],
    }

    this.logger.log(
      `Loaded MongoDB state: ${this.cache.cms.products.length} products, ${this.cache.admins.length} admins, ${this.cache.inquiries.length} inquiries, ${this.cache.commissions.length} commissions.`,
    )
    return this.cache
  }

  private enqueue(task: () => Promise<void>) {
    this.writeChain = this.writeChain
      .then(task)
      .catch((err) => this.logger.error('MongoDB persistence error', err))
  }

  private async syncAllToMongo(snapshot: DatabaseSchema): Promise<void> {
    await this.cmsModel.replaceOne(
      { _id: CMS_SINGLETON_ID },
      { _id: CMS_SINGLETON_ID, data: snapshot.cms, updatedAt: snapshot.updatedAt },
      { upsert: true },
    )

    // Keep admins, inquiries, and commissions synced cleanly
    const adminOps = snapshot.admins.map((a) => ({
      replaceOne: { filter: { id: a.id }, replacement: a, upsert: true },
    }))
    if (adminOps.length) await this.adminModel.bulkWrite(adminOps as never)

    const inqIds = snapshot.inquiries.map((i) => i.id)
    const inqOps = snapshot.inquiries.map((i) => ({
      replaceOne: { filter: { id: i.id }, replacement: i, upsert: true },
    }))
    if (inqOps.length) await this.inquiryModel.bulkWrite(inqOps as never)
    await this.inquiryModel.deleteMany(inqIds.length ? { id: { $nin: inqIds } } : {})

    const comIds = snapshot.commissions.map((c) => c.id)
    const comOps = snapshot.commissions.map((c) => ({
      replaceOne: { filter: { id: c.id }, replacement: c, upsert: true },
    }))
    if (comOps.length) await this.commissionModel.bulkWrite(comOps as never)
    await this.commissionModel.deleteMany(comIds.length ? { id: { $nin: comIds } } : {})
  }

  read(): DatabaseSchema {
    if (!this.cache) {
      return {
        version: 1,
        updatedAt: new Date().toISOString(),
        admins: [],
        cms: structuredClone(DEFAULT_CMS_DATA),
        inquiries: [],
        commissions: [],
      }
    }
    return this.cache
  }

  update(mutator: (db: DatabaseSchema) => void): DatabaseSchema {
    const db = this.cache ?? this.read()
    mutator(db)
    db.updatedAt = new Date().toISOString()
    this.cache = db
    const snapshot = structuredClone(db)
    this.enqueue(() => this.syncAllToMongo(snapshot))
    return db
  }

  // --- Media storage (persisted in MongoDB so uploads survive Render restarts) ---
  async saveMedia(input: { id: string; filename: string; mime: string; size: number; data: Buffer }) {
    await this.mediaModel.create({
      ...input,
      createdAt: new Date().toISOString(),
    })
  }

  async getMedia(id: string): Promise<MediaDoc | null> {
    return this.mediaModel.findOne({ id }).exec()
  }

  async deleteMedia(id: string) {
    await this.mediaModel.deleteOne({ id }).exec()
  }
}
