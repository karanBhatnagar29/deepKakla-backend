import { Type } from 'class-transformer'
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator'

export class OrderItemInputDto {
  @IsString()
  @MinLength(1)
  productId!: string

  @IsInt()
  @Min(1)
  quantity!: number

  @IsString()
  @MinLength(1)
  sizeId!: string

  @IsString()
  @MinLength(1)
  frameId!: string

  @IsOptional()
  @IsString()
  personalisation?: string

  @IsOptional()
  @IsBoolean()
  giftWrap?: boolean
}

export class OrderAddressInputDto {
  @IsString()
  @MinLength(2)
  name!: string

  @IsString()
  @Matches(/^[6-9]\d{9}$/, { message: 'Enter a valid 10-digit Indian mobile number.' })
  phone!: string

  @IsOptional()
  @IsEmail()
  email?: string

  @IsString()
  @MinLength(5)
  line1!: string

  @IsOptional()
  @IsString()
  line2?: string

  @IsString()
  @MinLength(2)
  city!: string

  @IsString()
  @MinLength(2)
  state!: string

  @IsString()
  @Matches(/^[1-9]\d{5}$/, { message: 'Enter a valid 6-digit PIN code.' })
  pincode!: string
}

export class CreateOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderItemInputDto)
  items!: OrderItemInputDto[]

  @IsOptional()
  @IsString()
  couponCode?: string

  @IsIn(['standard', 'express', 'white-glove'])
  deliveryMethod!: 'standard' | 'express' | 'white-glove'

  @ValidateNested()
  @Type(() => OrderAddressInputDto)
  shippingAddress!: OrderAddressInputDto

  @IsOptional()
  @ValidateNested()
  @Type(() => OrderAddressInputDto)
  billingAddress?: OrderAddressInputDto
}

export class VerifyRazorpayPaymentDto {
  @IsString()
  @MinLength(1)
  orderId!: string

  @IsString()
  @MinLength(1)
  razorpay_order_id!: string

  @IsString()
  @MinLength(1)
  razorpay_payment_id!: string

  @IsString()
  @MinLength(1)
  razorpay_signature!: string
}

export class UpdateAdminOrderDto {
  @IsOptional()
  @IsIn(['awaiting_payment', 'processing', 'framing', 'shipped', 'delivered', 'cancelled'])
  status?: 'awaiting_payment' | 'processing' | 'framing' | 'shipped' | 'delivered' | 'cancelled'

  @IsOptional()
  @IsIn(['pending', 'paid', 'failed', 'refunded'])
  paymentStatus?: 'pending' | 'paid' | 'failed' | 'refunded'

  @IsOptional()
  @IsString()
  courier?: string

  @IsOptional()
  @IsString()
  trackingId?: string

  @IsOptional()
  @IsString()
  eta?: string

  @IsOptional()
  @IsString()
  note?: string
}
