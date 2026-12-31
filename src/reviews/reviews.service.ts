import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { randomUUID } from 'node:crypto'
import type { Model } from 'mongoose'

import type { OrderDoc, ReviewDoc, UserDoc } from '../storage/schemas'
import { StorageService } from '../storage/storage.service'
import type { CreateReviewDto } from './reviews.dto'

export interface PublicReview {
  id: string
  productSlug: string
  orderNumber: string
  name: string
  city: string
  rating: number
  title: string
  body: string
  verified: boolean
  date: string
}

function toPublicReview(doc: Record<string, unknown>): PublicReview {
  return {
    id: String(doc.id),
    productSlug: String(doc.productSlug),
    orderNumber: String(doc.orderNumber ?? ''),
    name: String(doc.name),
    city: String(doc.city ?? ''),
    rating: Number(doc.rating),
    title: String(doc.title),
    body: String(doc.body),
    verified: Boolean(doc.verified ?? true),
    date: String(doc.createdAt ?? '').slice(0, 10),
  }
}

@Injectable()
export class ReviewsService {
  constructor(
    @InjectModel('Review') private readonly reviewModel: Model<ReviewDoc>,
    @InjectModel('Order') private readonly orderModel: Model<OrderDoc>,
    @InjectModel('User') private readonly userModel: Model<UserDoc>,
    private readonly storage: StorageService,
  ) {}

  private async findVerifiedPurchase(userId: string, productSlug: string): Promise<OrderDoc | null> {
    const orders = await this.orderModel
      .find({
        userId,
        status: { $in: ['processing', 'framing', 'shipped', 'delivered'] },
      })
      .sort({ createdAt: -1 })
      .lean()
      .exec()

    for (const order of orders) {
      if (order.paymentMethod === 'razorpay' && order.paymentStatus !== 'paid') continue
      const match = (order.items ?? []).some((item) => item.slug === productSlug)
      if (match) return order as unknown as OrderDoc
    }
    return null
  }

  private async syncProductRating(productSlug: string): Promise<void> {
    const reviews = await this.reviewModel.find({ productSlug }).lean().exec()
    const count = reviews.length
    const avg = count ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / count) * 10) / 10 : 0

    this.storage.update((db) => {
      db.cms.products = db.cms.products.map((p) =>
        p.slug === productSlug ? { ...p, rating: avg, reviewCount: count } : p,
      )
    })
  }

  async listAll(): Promise<PublicReview[]> {
    const rows = await this.reviewModel.find().sort({ createdAt: -1 }).limit(30).lean().exec()
    return rows.map((r) => toPublicReview(r as unknown as Record<string, unknown>))
  }

  async listForProduct(productSlug: string) {
    const rows = await this.reviewModel
      .find({ productSlug })
      .sort({ createdAt: -1 })
      .lean()
      .exec()

    const count = rows.length
    const averageRating = count
      ? Math.round((rows.reduce((sum, r) => sum + r.rating, 0) / count) * 10) / 10
      : 0

    const breakdown = [5, 4, 3, 2, 1].map((stars) => {
      const n = rows.filter((r) => Math.round(r.rating) === stars).length
      return { stars, count: n, pct: count ? Math.round((n / count) * 100) : 0 }
    })

    return {
      averageRating,
      count,
      breakdown,
      reviews: rows.map((r) => toPublicReview(r as unknown as Record<string, unknown>)),
    }
  }

  async checkEligibility(userId: string, productSlug: string) {
    const existing = await this.reviewModel.findOne({ userId, productSlug }).lean().exec()
    if (existing) {
      return {
        canReview: false,
        alreadyReviewed: true,
        reason: 'You have already reviewed this artwork.',
      }
    }

    const purchase = await this.findVerifiedPurchase(userId, productSlug)
    if (!purchase) {
      return {
        canReview: false,
        alreadyReviewed: false,
        reason: 'Only verified buyers who have purchased this artwork can write a review.',
      }
    }

    return {
      canReview: true,
      alreadyReviewed: false,
      orderNumber: purchase.orderNumber,
    }
  }

  async create(userId: string, dto: CreateReviewDto): Promise<PublicReview> {
    const slug = dto.productSlug.trim()
    const productExists = this.storage.read().cms.products.some((p) => p.slug === slug)
    if (!productExists) {
      throw new NotFoundException('Artwork not found.')
    }

    const existing = await this.reviewModel.findOne({ userId, productSlug: slug }).lean().exec()
    if (existing) {
      throw new ConflictException('You have already reviewed this artwork.')
    }

    const purchase = await this.findVerifiedPurchase(userId, slug)
    if (!purchase) {
      throw new ForbiddenException('Only verified buyers who have purchased this artwork can submit a review.')
    }

    const user = await this.userModel.findOne({ id: userId }).lean().exec()
    if (!user) throw new BadRequestException('Customer account not found.')

    const city = dto.city?.trim() || purchase.shippingAddress?.city || ''
    const now = new Date().toISOString()

    const created = await this.reviewModel.create({
      id: `rev-${randomUUID()}`,
      productSlug: slug,
      userId,
      orderId: purchase.id,
      orderNumber: purchase.orderNumber,
      name: user.name,
      city,
      rating: dto.rating,
      title: dto.title.trim(),
      body: dto.body.trim(),
      verified: true,
      createdAt: now,
    })

    await this.syncProductRating(slug)
    return toPublicReview(created.toObject() as unknown as Record<string, unknown>)
  }

  async deleteByAdmin(id: string): Promise<{ deleted: string }> {
    const found = await this.reviewModel.findOneAndDelete({ id }).lean().exec()
    if (!found) throw new NotFoundException('Review not found.')
    await this.syncProductRating(found.productSlug)
    return { deleted: id }
  }
}
