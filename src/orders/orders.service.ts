import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { InjectModel } from '@nestjs/mongoose'
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import type { Model } from 'mongoose'

import type { CMSProduct } from '../cms/cms.types'
import type {
  OrderDoc,
  OrderItemRecord,
  OrderStatusType,
  OrderTimelineRecord,
  PaymentStatusType,
  UserDoc,
} from '../storage/schemas'
import { StorageService } from '../storage/storage.service'
import type { CreateOrderDto, UpdateAdminOrderDto, VerifyRazorpayPaymentDto } from './orders.dto'

const FREE_SHIPPING_THRESHOLD = 5000
const STANDARD_SHIPPING = 149
const EXPRESS_SHIPPING = 299
const WHITE_GLOVE_SHIPPING = 999
const TAX_RATE = 0.05
const GIFT_WRAP_PRICE = 199
const COD_MAX_TOTAL = 20000

const SIZE_SETS: Record<string, { id: string; label: string; priceDelta: number }[]> = {
  art: [
    { id: 's', label: 'Small', priceDelta: 0 },
    { id: 'm', label: 'Medium', priceDelta: 600 },
    { id: 'l', label: 'Large', priceDelta: 1200 },
  ],
  hang: [{ id: 's', label: 'Single', priceDelta: 0 }],
  decor: [
    { id: 's', label: 'Single', priceDelta: 0 },
    { id: 'm', label: 'Set of 2', priceDelta: 650 },
  ],
  gift: [
    { id: 's', label: 'Single', priceDelta: 0 },
    { id: 'm', label: 'Gift Duo', priceDelta: 750 },
  ],
}

const FRAME_OPTIONS: { id: string; label: string; priceDelta: number }[] = [
  { id: 'none', label: 'Unframed', priceDelta: 0 },
  { id: 'oak', label: 'Natural Oak', priceDelta: 900 },
  { id: 'black', label: 'Gallery Black', priceDelta: 900 },
  { id: 'gold', label: 'Antique Gold', priceDelta: 1400 },
]

function deliveryPrice(method: 'standard' | 'express' | 'white-glove', discountedSubtotal: number): number {
  if (method === 'express') return EXPRESS_SHIPPING
  if (method === 'white-glove') return WHITE_GLOVE_SHIPPING
  return discountedSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING
}

function generateOrderNumber(): string {
  const num = Math.floor(1000 + Math.random() * 9000)
  const suffix = Date.now().toString().slice(-3)
  return `DK-${num}${suffix}`
}

function safeCompareHex(expected: string, actual: string): boolean {
  try {
    const a = Buffer.from(expected, 'utf8')
    const b = Buffer.from(actual, 'utf8')
    if (a.length !== b.length) return false
    return timingSafeEqual(a, b)
  } catch {
    return false
  }
}

export interface OrderResponse {
  id: string
  orderNumber: string
  userId: string
  userName: string
  userEmail: string
  userPhone: string
  status: OrderStatusType
  paymentMethod: 'razorpay' | 'cod'
  paymentStatus: PaymentStatusType
  razorpayOrderId?: string
  razorpayPaymentId?: string
  items: OrderItemRecord[]
  subtotal: number
  discount: number
  couponCode?: string
  shipping: number
  tax: number
  total: number
  deliveryMethod: 'standard' | 'express' | 'white-glove'
  shippingAddress: OrderDoc['shippingAddress']
  billingAddress?: OrderDoc['billingAddress']
  courier?: string
  trackingId?: string
  eta?: string
  timeline: OrderTimelineRecord[]
  createdAt: string
  updatedAt: string
}

function toOrderResponse(doc: Record<string, unknown>): OrderResponse {
  const { _id, ...rest } = doc
  void _id
  return rest as unknown as OrderResponse
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name)

  constructor(
    @InjectModel('Order') private readonly orderModel: Model<OrderDoc>,
    @InjectModel('User') private readonly userModel: Model<UserDoc>,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  private getRazorpayCredentials(): { keyId: string; keySecret: string } {
    const keyId = this.config.get<string>('RAZORPAY_KEY_ID')?.trim()
    const keySecret = this.config.get<string>('RAZORPAY_KEY_SECRET')?.trim()
    if (!keyId || !keySecret) {
      throw new ServiceUnavailableException(
        'Online payments are not configured yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on Render.',
      )
    }
    return { keyId, keySecret }
  }

  private computeOrder(dto: CreateOrderDto): {
    items: OrderItemRecord[]
    subtotal: number
    discount: number
    couponCode?: string
    shipping: number
    tax: number
    total: number
  } {
    const cms = this.storage.read().cms
    const products = cms.products

    const items: OrderItemRecord[] = dto.items.map((line) => {
      const product: CMSProduct | undefined = products.find(
        (p) => (p.id === line.productId || p.slug === line.productId) && p.active !== false,
      )
      if (!product) {
        throw new BadRequestException(`Product "${line.productId}" is no longer available.`)
      }
      if (!product.inStock) {
        throw new BadRequestException(`"${product.name}" is currently out of stock.`)
      }

      const sizes = SIZE_SETS[product.sizeSet] ?? SIZE_SETS.art
      const size = sizes.find((s) => s.id === line.sizeId) ?? sizes[0]
      const allowedFrames =
        product.category === 'decor' || product.category === 'gifts'
          ? FRAME_OPTIONS.filter((f) => f.id === 'none')
          : FRAME_OPTIONS
      const frame = allowedFrames.find((f) => f.id === line.frameId) ?? allowedFrames[0]

      const unitPrice = product.price + size.priceDelta + frame.priceDelta + (line.giftWrap ? GIFT_WRAP_PRICE : 0)
      const variant = [size.label, frame.id !== 'none' ? frame.label : null].filter(Boolean).join(' · ')

      return {
        productId: product.id,
        name: product.name,
        slug: product.slug,
        image: product.images[0] ?? '/images/products/product-01.jpg',
        quantity: line.quantity,
        price: unitPrice,
        variant,
        personalisation: line.personalisation?.trim() || undefined,
        giftWrap: Boolean(line.giftWrap),
      }
    })

    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)

    let discount = 0
    let couponCode: string | undefined
    if (dto.couponCode?.trim()) {
      const normalized = dto.couponCode.trim().toUpperCase()
      const coupon = cms.coupons.find((c) => c.code.toUpperCase() === normalized && c.active !== false)
      if (coupon && subtotal >= coupon.min) {
        discount =
          coupon.type === 'percent'
            ? Math.round((subtotal * coupon.value) / 100)
            : Math.min(coupon.value, subtotal)
        couponCode = coupon.code
      }
    }

    const discounted = Math.max(0, subtotal - discount)
    const shipping = deliveryPrice(dto.deliveryMethod, discounted)
    const tax = Math.round(discounted * TAX_RATE)
    const total = discounted + shipping + tax

    return { items, subtotal, discount, couponCode, shipping, tax, total }
  }

  private decrementStockForOrder(items: OrderItemRecord[], orderNumber: string): void {
    this.storage.update((db) => {
      db.cms.products = db.cms.products.map((p) => {
        const line = items.find((i) => i.productId === p.id || i.slug === p.slug)
        if (!line) return p
        const nextStock = Math.max(0, (Number(p.stock) || 0) - line.quantity)
        const nextSold = (Number(p.sold) || 0) + line.quantity
        return {
          ...p,
          stock: nextStock,
          sold: nextSold,
          inStock: nextStock > 0 ? p.inStock : false,
        }
      })
    })
    this.logger.log(`Updated stock for order ${orderNumber}.`)
  }

  async createRazorpayOrder(userId: string, dto: CreateOrderDto) {
    const user = await this.userModel.findOne({ id: userId }).lean().exec()
    if (!user) throw new NotFoundException('Account not found.')

    const { keyId, keySecret } = this.getRazorpayCredentials()
    const computed = this.computeOrder(dto)
    const amountPaise = Math.round(computed.total * 100)
    if (amountPaise < 100) {
      throw new BadRequestException('Order total must be at least ₹1.')
    }

    const orderId = `ord-${randomUUID()}`
    const orderNumber = generateOrderNumber()

    // Create order on Razorpay via REST API (zero extra npm dependency)
    const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString('base64')
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: orderNumber,
        notes: {
          deepkalaOrderId: orderId,
          orderNumber,
          customerEmail: user.email,
        },
      }),
    })

    if (!rzpRes.ok) {
      const errText = await rzpRes.text()
      this.logger.error(`Razorpay order creation failed (${rzpRes.status}): ${errText}`)
      throw new InternalServerErrorException('Could not initiate Razorpay payment. Please try again.')
    }

    const rzpOrder = (await rzpRes.json()) as { id: string; amount: number; currency: string }
    const now = new Date().toISOString()

    const doc = await this.orderModel.create({
      id: orderId,
      orderNumber,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      userPhone: dto.shippingAddress.phone || user.phone,
      status: 'awaiting_payment',
      paymentMethod: 'razorpay',
      paymentStatus: 'pending',
      razorpayOrderId: rzpOrder.id,
      items: computed.items,
      subtotal: computed.subtotal,
      discount: computed.discount,
      couponCode: computed.couponCode,
      shipping: computed.shipping,
      tax: computed.tax,
      total: computed.total,
      deliveryMethod: dto.deliveryMethod,
      shippingAddress: {
        ...dto.shippingAddress,
        email: dto.shippingAddress.email || user.email,
      },
      billingAddress: dto.billingAddress ?? dto.shippingAddress,
      eta: dto.deliveryMethod === 'express' ? '2–3 business days' : '4–7 business days',
      timeline: [
        {
          label: 'Order initiated',
          detail: 'Awaiting online payment confirmation',
          done: true,
          date: now.slice(0, 10),
        },
      ],
      createdAt: now,
      updatedAt: now,
    })

    return {
      keyId,
      razorpayOrderId: rzpOrder.id,
      amountPaise: rzpOrder.amount,
      currency: rzpOrder.currency,
      order: toOrderResponse(doc.toObject() as unknown as Record<string, unknown>),
    }
  }

  async verifyRazorpayPayment(userId: string, dto: VerifyRazorpayPaymentDto): Promise<OrderResponse> {
    const { keySecret } = this.getRazorpayCredentials()
    const order = await this.orderModel.findOne({ id: dto.orderId, userId }).exec()
    if (!order) throw new NotFoundException('Order not found.')

    if (order.razorpayOrderId !== dto.razorpay_order_id) {
      throw new BadRequestException('Payment order ID does not match.')
    }

    const expectedSig = createHmac('sha256', keySecret)
      .update(`${dto.razorpay_order_id}|${dto.razorpay_payment_id}`)
      .digest('hex')

    if (!safeCompareHex(expectedSig, dto.razorpay_signature)) {
      order.paymentStatus = 'failed'
      order.updatedAt = new Date().toISOString()
      await order.save()
      throw new BadRequestException('Payment signature verification failed.')
    }

    if (order.paymentStatus !== 'paid') {
      const now = new Date().toISOString()
      order.paymentStatus = 'paid'
      order.razorpayPaymentId = dto.razorpay_payment_id
      order.status = 'processing'
      order.timeline = [
        ...(order.timeline ?? []),
        {
          label: 'Payment received',
          detail: `Paid via Razorpay (${dto.razorpay_payment_id})`,
          done: true,
          date: now.slice(0, 10),
        },
        {
          label: 'Preparing artwork',
          detail: 'Being signed & wrapped at our Muddapur, Karnataka studio',
          done: false,
        },
      ]
      order.updatedAt = now
      await order.save()
      this.decrementStockForOrder(order.items, order.orderNumber)
    }

    return toOrderResponse(order.toObject() as unknown as Record<string, unknown>)
  }

  async handleRazorpayWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    const webhookSecret = this.config.get<string>('RAZORPAY_WEBHOOK_SECRET')?.trim()
    if (!webhookSecret) {
      this.logger.warn('RAZORPAY_WEBHOOK_SECRET not set — skipping webhook verification.')
      return { ok: false, reason: 'webhook_secret_not_configured' }
    }
    if (!rawBody || !signature) {
      throw new BadRequestException('Missing webhook body or signature.')
    }

    const expected = createHmac('sha256', webhookSecret).update(rawBody).digest('hex')
    if (!safeCompareHex(expected, signature)) {
      throw new BadRequestException('Invalid webhook signature.')
    }

    const payload = JSON.parse(rawBody.toString('utf8')) as {
      event?: string
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string; status?: string } }
      }
    }

    const event = payload.event
    const payment = payload.payload?.payment?.entity
    const rzpOrderId = payment?.order_id
    if (!rzpOrderId) return { ok: true, ignored: true }

    const order = await this.orderModel.findOne({ razorpayOrderId: rzpOrderId }).exec()
    if (!order) return { ok: true, orderFound: false }

    const now = new Date().toISOString()
    if ((event === 'payment.captured' || event === 'order.paid') && order.paymentStatus !== 'paid') {
      order.paymentStatus = 'paid'
      order.razorpayPaymentId = payment?.id ?? order.razorpayPaymentId
      if (order.status === 'awaiting_payment') order.status = 'processing'
      order.timeline = [
        ...(order.timeline ?? []),
        {
          label: 'Payment confirmed',
          detail: payment?.id ? `Confirmed via Razorpay (${payment.id})` : 'Confirmed via Razorpay',
          done: true,
          date: now.slice(0, 10),
        },
      ]
      order.updatedAt = now
      await order.save()
      this.decrementStockForOrder(order.items, order.orderNumber)
      this.logger.log(`Webhook marked order ${order.orderNumber} as paid.`)
    } else if (event === 'payment.failed' && order.paymentStatus === 'pending') {
      order.paymentStatus = 'failed'
      order.timeline = [
        ...(order.timeline ?? []),
        {
          label: 'Payment failed',
          detail: 'Razorpay reported a failed payment attempt',
          done: false,
          date: now.slice(0, 10),
        },
      ]
      order.updatedAt = now
      await order.save()
    }

    return { ok: true }
  }

  async createCodOrder(userId: string, dto: CreateOrderDto): Promise<OrderResponse> {
    const user = await this.userModel.findOne({ id: userId }).lean().exec()
    if (!user) throw new NotFoundException('Account not found.')

    const computed = this.computeOrder(dto)
    if (computed.total > COD_MAX_TOTAL) {
      throw new BadRequestException(
        `Cash on Delivery is available only for orders up to ₹${COD_MAX_TOTAL.toLocaleString('en-IN')}. Please pay online with Razorpay.`,
      )
    }

    const now = new Date().toISOString()
    const doc = await this.orderModel.create({
      id: `ord-${randomUUID()}`,
      orderNumber: generateOrderNumber(),
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      userPhone: dto.shippingAddress.phone || user.phone,
      status: 'processing',
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      items: computed.items,
      subtotal: computed.subtotal,
      discount: computed.discount,
      couponCode: computed.couponCode,
      shipping: computed.shipping,
      tax: computed.tax,
      total: computed.total,
      deliveryMethod: dto.deliveryMethod,
      shippingAddress: {
        ...dto.shippingAddress,
        email: dto.shippingAddress.email || user.email,
      },
      billingAddress: dto.billingAddress ?? dto.shippingAddress,
      eta: dto.deliveryMethod === 'express' ? '2–3 business days' : '4–7 business days',
      timeline: [
        {
          label: 'Order placed (Cash on Delivery)',
          detail: 'Confirmed and sent to our Muddapur, Karnataka studio',
          done: true,
          date: now.slice(0, 10),
        },
        {
          label: 'Preparing artwork',
          detail: 'Being signed & wrapped carefully',
          done: false,
        },
      ],
      createdAt: now,
      updatedAt: now,
    })

    this.decrementStockForOrder(computed.items, doc.orderNumber)
    return toOrderResponse(doc.toObject() as unknown as Record<string, unknown>)
  }

  async listCustomerOrders(userId: string): Promise<OrderResponse[]> {
    const rows = await this.orderModel
      .find({ userId, status: { $ne: 'awaiting_payment' } })
      .sort({ createdAt: -1 })
      .lean()
      .exec()
    return rows.map((row) => toOrderResponse(row as unknown as Record<string, unknown>))
  }

  async trackOrder(orderNumber: string) {
    const normalized = orderNumber.trim().toUpperCase()
    const order = await this.orderModel.findOne({ orderNumber: normalized }).lean().exec()
    if (!order) {
      throw new NotFoundException(`Order "${normalized}" not found.`)
    }
    // Non-PII public tracking view
    return {
      orderNumber: order.orderNumber,
      date: order.createdAt.slice(0, 10),
      status: order.status,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      total: order.total,
      courier: order.courier,
      trackingId: order.trackingId,
      eta: order.eta,
      items: order.items.map((i) => ({
        name: i.name,
        slug: i.slug,
        image: i.image,
        quantity: i.quantity,
        price: i.price,
        variant: i.variant,
      })),
      timeline: order.timeline,
    }
  }

  async listAllAdminOrders(): Promise<OrderResponse[]> {
    const rows = await this.orderModel.find().sort({ createdAt: -1 }).lean().exec()
    return rows.map((row) => toOrderResponse(row as unknown as Record<string, unknown>))
  }

  async updateAdminOrder(id: string, dto: UpdateAdminOrderDto): Promise<OrderResponse> {
    const order = await this.orderModel.findOne({ id }).exec()
    if (!order) throw new NotFoundException('Order not found.')

    const now = new Date().toISOString()
    const timeline = [...(order.timeline ?? [])]

    if (dto.status && dto.status !== order.status) {
      order.status = dto.status
      const labelMap: Record<OrderStatusType, string> = {
        awaiting_payment: 'Awaiting payment',
        processing: 'Order processing',
        framing: 'In the framing studio',
        shipped: 'Shipped',
        delivered: 'Delivered',
        cancelled: 'Order cancelled',
      }
      timeline.push({
        label: labelMap[dto.status],
        detail:
          dto.note?.trim() ||
          (dto.status === 'shipped' && dto.trackingId
            ? `${dto.courier || 'Courier'} · Tracking ${dto.trackingId}`
            : `Updated by studio`),
        done: dto.status !== 'awaiting_payment' && dto.status !== 'cancelled',
        date: now.slice(0, 10),
      })
    } else if (dto.note?.trim()) {
      timeline.push({
        label: 'Studio update',
        detail: dto.note.trim(),
        done: true,
        date: now.slice(0, 10),
      })
    }

    if (dto.paymentStatus) order.paymentStatus = dto.paymentStatus
    if (dto.courier !== undefined) order.courier = dto.courier.trim() || undefined
    if (dto.trackingId !== undefined) order.trackingId = dto.trackingId.trim() || undefined
    if (dto.eta !== undefined) order.eta = dto.eta.trim() || undefined

    order.timeline = timeline
    order.updatedAt = now
    await order.save()
    return toOrderResponse(order.toObject() as unknown as Record<string, unknown>)
  }
}
