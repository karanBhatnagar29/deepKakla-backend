import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator'

export class MoveItemDto {
  @IsIn([-1, 1])
  direction!: -1 | 1
}

export class ValidateCouponDto {
  @IsString()
  code!: string

  @IsNumber()
  @Min(0)
  subtotal!: number
}

export class CreateContactDto {
  @IsString()
  @MinLength(2)
  name!: string

  @IsEmail()
  email!: string

  @IsOptional()
  @IsString()
  phone?: string

  @IsOptional()
  @IsString()
  orderId?: string

  @IsString()
  @MinLength(2)
  topic!: string

  @IsString()
  @MinLength(5)
  message!: string
}

export class UpdateInquiryStatusDto {
  @IsIn(['new', 'read', 'resolved'])
  status!: 'new' | 'read' | 'resolved'
}

export class CreateCommissionDto {
  @IsString()
  category!: string

  @IsString()
  size!: string

  @IsString()
  material!: string

  @IsString()
  palette!: string

  @IsString()
  budget!: string

  @IsString()
  delivery!: string

  @IsBoolean()
  giftWrap!: boolean

  @IsNumber()
  @Min(0)
  estimate!: number

  @IsString()
  @MinLength(10)
  requirements!: string

  @IsOptional()
  @IsString()
  personalisation?: string

  @IsString()
  @MinLength(2)
  name!: string

  @IsEmail()
  email!: string

  @IsString()
  @MinLength(10)
  phone!: string
}

export class UpdateCommissionStatusDto {
  @IsIn(['new', 'reviewing', 'quoted', 'completed'])
  status!: 'new' | 'reviewing' | 'quoted' | 'completed'
}

export class UpdateAnnouncementsDto {
  @IsArray()
  @IsString({ each: true })
  announcements!: string[]
}

export class UploadImageDto {
  @IsString()
  filename!: string

  @IsString()
  dataUrl!: string
}
