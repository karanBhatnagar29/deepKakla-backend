import { Schema, type Document } from 'mongoose'

import type {
  AdminUser,
  CMSData,
  CommissionRequest,
  ContactInquiry,
} from '../cms/cms.types'

export interface CmsDoc extends Document<string> {
  _id: string
  data: CMSData
  updatedAt: string
}

export const CmsSchema = new Schema<CmsDoc>(
  {
    _id: { type: String, required: true },
    data: { type: Schema.Types.Mixed, required: true },
    updatedAt: { type: String, required: true },
  },
  { collection: 'deepkala_cms', versionKey: false },
)

export interface AdminDoc extends Omit<AdminUser, 'id'>, Document {
  id: string
}

export const AdminSchema = new Schema<AdminDoc>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    role: { type: String, enum: ['admin'], default: 'admin' },
    passwordHash: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { collection: 'deepkala_admins', versionKey: false },
)

export interface InquiryDoc extends Omit<ContactInquiry, 'id'>, Document {
  id: string
}

export const InquirySchema = new Schema<InquiryDoc>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String },
    orderId: { type: String },
    topic: { type: String, required: true },
    message: { type: String, required: true },
    status: { type: String, enum: ['new', 'read', 'resolved'], default: 'new', index: true },
    createdAt: { type: String, required: true, index: true },
  },
  { collection: 'deepkala_inquiries', versionKey: false },
)

export interface CommissionDoc extends Omit<CommissionRequest, 'id'>, Document {
  id: string
}

export const CommissionSchema = new Schema<CommissionDoc>(
  {
    id: { type: String, required: true, unique: true, index: true },
    reference: { type: String, required: true, unique: true, index: true },
    category: { type: String, required: true },
    size: { type: String, required: true },
    material: { type: String, required: true },
    palette: { type: String, required: true },
    budget: { type: String, required: true },
    delivery: { type: String, required: true },
    giftWrap: { type: Boolean, default: false },
    estimate: { type: Number, required: true },
    requirements: { type: String, required: true },
    personalisation: { type: String },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    status: { type: String, enum: ['new', 'reviewing', 'quoted', 'completed'], default: 'new', index: true },
    createdAt: { type: String, required: true, index: true },
  },
  { collection: 'deepkala_commissions', versionKey: false },
)

export interface MediaDoc extends Document {
  id: string
  filename: string
  mime: string
  size: number
  data: Buffer
  createdAt: string
}

export const MediaSchema = new Schema<MediaDoc>(
  {
    id: { type: String, required: true, unique: true, index: true },
    filename: { type: String, required: true },
    mime: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
    createdAt: { type: String, required: true },
  },
  { collection: 'deepkala_media', versionKey: false },
)

export interface UserAddressRecord {
  id: string
  label: string
  name: string
  phone: string
  line1: string
  line2: string
  city: string
  state: string
  pincode: string
  isDefault: boolean
}

export interface UserDoc extends Document {
  id: string
  name: string
  email: string
  phone: string
  passwordHash: string
  role: 'customer'
  addresses: UserAddressRecord[]
  createdAt: string
  updatedAt: string
}

const UserAddressSchema = new Schema<UserAddressRecord>(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    name: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String, default: '' },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    isDefault: { type: Boolean, default: false },
  },
  { _id: false },
)

export const UserSchema = new Schema<UserDoc>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer'], default: 'customer' },
    addresses: { type: [UserAddressSchema], default: [] },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { collection: 'deepkala_users', versionKey: false },
)

export type OrderStatusType =
  | 'awaiting_payment'
  | 'processing'
  | 'framing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'

export type PaymentMethodType = 'razorpay' | 'cod'
export type PaymentStatusType = 'pending' | 'paid' | 'failed' | 'refunded'

export interface OrderItemRecord {
  productId: string
  name: string
  slug: string
  image: string
  quantity: number
  price: number
  variant: string
  personalisation?: string
  giftWrap?: boolean
}

export interface OrderAddressSnapshot {
  name: string
  phone: string
  email?: string
  line1: string
  line2?: string
  city: string
  state: string
  pincode: string
}

export interface OrderTimelineRecord {
  label: string
  detail: string
  done: boolean
  date?: string
}

export interface OrderDoc extends Document {
  id: string
  orderNumber: string
  userId: string
  userName: string
  userEmail: string
  userPhone: string
  status: OrderStatusType
  paymentMethod: PaymentMethodType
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
  shippingAddress: OrderAddressSnapshot
  billingAddress?: OrderAddressSnapshot
  courier?: string
  trackingId?: string
  eta?: string
  timeline: OrderTimelineRecord[]
  createdAt: string
  updatedAt: string
}

export const OrderSchema = new Schema<OrderDoc>(
  {
    id: { type: String, required: true, unique: true, index: true },
    orderNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    userEmail: { type: String, required: true },
    userPhone: { type: String, required: true },
    status: {
      type: String,
      enum: ['awaiting_payment', 'processing', 'framing', 'shipped', 'delivered', 'cancelled'],
      default: 'awaiting_payment',
      index: true,
    },
    paymentMethod: { type: String, enum: ['razorpay', 'cod'], required: true },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
      index: true,
    },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: { type: String },
    items: { type: [Schema.Types.Mixed] as never, required: true },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    couponCode: { type: String },
    shipping: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: { type: Number, required: true },
    deliveryMethod: {
      type: String,
      enum: ['standard', 'express', 'white-glove'],
      default: 'standard',
    },
    shippingAddress: { type: Schema.Types.Mixed, required: true },
    billingAddress: { type: Schema.Types.Mixed },
    courier: { type: String },
    trackingId: { type: String },
    eta: { type: String },
    timeline: { type: [Schema.Types.Mixed] as never, default: [] },
    createdAt: { type: String, required: true, index: true },
    updatedAt: { type: String, required: true },
  },
  { collection: 'deepkala_orders', versionKey: false },
)

export interface ReviewDoc extends Document {
  id: string
  productSlug: string
  userId: string
  orderId: string
  orderNumber: string
  name: string
  city: string
  rating: number
  title: string
  body: string
  verified: boolean
  createdAt: string
}

export const ReviewSchema = new Schema<ReviewDoc>(
  {
    id: { type: String, required: true, unique: true, index: true },
    productSlug: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    orderId: { type: String, required: true },
    orderNumber: { type: String, required: true },
    name: { type: String, required: true },
    city: { type: String, default: '' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, required: true },
    body: { type: String, required: true },
    verified: { type: Boolean, default: true },
    createdAt: { type: String, required: true, index: true },
  },
  { collection: 'deepkala_reviews', versionKey: false },
)
ReviewSchema.index({ userId: 1, productSlug: 1 }, { unique: true })
