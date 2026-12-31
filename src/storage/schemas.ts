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
