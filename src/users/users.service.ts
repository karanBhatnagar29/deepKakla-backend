import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { InjectModel } from '@nestjs/mongoose'
import * as bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import type { Model } from 'mongoose'

import type { JwtPayload } from '../auth/jwt-auth.guard'
import type { UserAddressRecord, UserDoc } from '../storage/schemas'
import type { AddAddressDto, ChangeUserPasswordDto, LoginUserDto, RegisterUserDto, UpdateProfileDto } from './users.dto'

export interface PublicUser {
  id: string
  name: string
  email: string
  phone: string
  role: 'customer'
  addresses: UserAddressRecord[]
  createdAt: string
}

function toPublicUser(doc: Pick<UserDoc, 'id' | 'name' | 'email' | 'phone' | 'role' | 'addresses' | 'createdAt'>): PublicUser {
  return {
    id: doc.id,
    name: doc.name,
    email: doc.email,
    phone: doc.phone,
    role: 'customer',
    addresses: Array.isArray(doc.addresses) ? doc.addresses : [],
    createdAt: doc.createdAt,
  }
}

@Injectable()
export class UsersService {
  constructor(
    @InjectModel('User') private readonly userModel: Model<UserDoc>,
    private readonly jwt: JwtService,
  ) {}

  private signToken(user: PublicUser): string {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: 'customer',
    }
    return this.jwt.sign(payload)
  }

  async register(dto: RegisterUserDto): Promise<{ accessToken: string; user: PublicUser }> {
    const email = dto.email.trim().toLowerCase()
    const existing = await this.userModel.findOne({ email }).lean().exec()
    if (existing) {
      throw new ConflictException('An account with this email already exists. Please sign in.')
    }

    const now = new Date().toISOString()
    const passwordHash = await bcrypt.hash(dto.password, 10)
    const id = `usr-${randomUUID()}`

    const created = await this.userModel.create({
      id,
      name: dto.name.trim(),
      email,
      phone: dto.phone.trim(),
      passwordHash,
      role: 'customer',
      addresses: [],
      createdAt: now,
      updatedAt: now,
    })

    const user = toPublicUser(created)
    return { accessToken: this.signToken(user), user }
  }

  async login(dto: LoginUserDto): Promise<{ accessToken: string; user: PublicUser }> {
    const email = dto.email.trim().toLowerCase()
    const found = await this.userModel.findOne({ email }).lean().exec()
    if (!found) {
      throw new UnauthorizedException('Invalid email or password.')
    }
    const valid = await bcrypt.compare(dto.password, found.passwordHash)
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password.')
    }
    const user = toPublicUser(found)
    return { accessToken: this.signToken(user), user }
  }

  async getById(userId: string): Promise<PublicUser> {
    const found = await this.userModel.findOne({ id: userId }).lean().exec()
    if (!found) {
      throw new NotFoundException('Account not found.')
    }
    return toPublicUser(found)
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<PublicUser> {
    const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() }
    if (dto.name !== undefined) patch.name = dto.name.trim()
    if (dto.phone !== undefined) patch.phone = dto.phone.trim()

    const updated = await this.userModel
      .findOneAndUpdate({ id: userId }, { $set: patch }, { new: true })
      .lean()
      .exec()
    if (!updated) throw new NotFoundException('Account not found.')
    return toPublicUser(updated)
  }

  async changePassword(userId: string, dto: ChangeUserPasswordDto): Promise<{ ok: true }> {
    const found = await this.userModel.findOne({ id: userId }).exec()
    if (!found) throw new NotFoundException('Account not found.')

    const valid = await bcrypt.compare(dto.currentPassword, found.passwordHash)
    if (!valid) throw new BadRequestException('Current password is incorrect.')

    found.passwordHash = await bcrypt.hash(dto.newPassword, 10)
    found.updatedAt = new Date().toISOString()
    await found.save()
    return { ok: true }
  }

  async addAddress(userId: string, dto: AddAddressDto): Promise<UserAddressRecord[]> {
    const found = await this.userModel.findOne({ id: userId }).exec()
    if (!found) throw new NotFoundException('Account not found.')

    const existing = Array.isArray(found.addresses) ? [...found.addresses] : []
    const isDefault = Boolean(dto.isDefault) || existing.length === 0
    const nextAddress: UserAddressRecord = {
      id: `addr-${randomUUID().slice(0, 8)}`,
      label: dto.label.trim(),
      name: dto.name.trim(),
      phone: dto.phone.trim(),
      line1: dto.line1.trim(),
      line2: (dto.line2 ?? '').trim(),
      city: dto.city.trim(),
      state: dto.state.trim(),
      pincode: dto.pincode.trim(),
      isDefault,
    }

    const updated = isDefault
      ? [nextAddress, ...existing.map((a) => ({ ...a, isDefault: false }))]
      : [...existing, nextAddress]

    found.addresses = updated
    found.updatedAt = new Date().toISOString()
    await found.save()
    return found.addresses
  }

  async removeAddress(userId: string, addressId: string): Promise<UserAddressRecord[]> {
    const found = await this.userModel.findOne({ id: userId }).exec()
    if (!found) throw new NotFoundException('Account not found.')

    const remaining = (found.addresses ?? []).filter((a) => a.id !== addressId)
    if (remaining.length && !remaining.some((a) => a.isDefault)) {
      remaining[0] = { ...remaining[0], isDefault: true }
    }
    found.addresses = remaining
    found.updatedAt = new Date().toISOString()
    await found.save()
    return found.addresses
  }

  async setDefaultAddress(userId: string, addressId: string): Promise<UserAddressRecord[]> {
    const found = await this.userModel.findOne({ id: userId }).exec()
    if (!found) throw new NotFoundException('Account not found.')

    const exists = (found.addresses ?? []).some((a) => a.id === addressId)
    if (!exists) throw new NotFoundException('Address not found.')

    found.addresses = found.addresses.map((a) => ({ ...a, isDefault: a.id === addressId }))
    found.updatedAt = new Date().toISOString()
    await found.save()
    return found.addresses
  }
}
