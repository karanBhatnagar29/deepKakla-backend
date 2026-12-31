import { IsBoolean, IsEmail, IsOptional, IsString, Matches, MinLength } from 'class-validator'

export class RegisterUserDto {
  @IsString()
  @MinLength(2)
  name!: string

  @IsEmail()
  email!: string

  @IsString()
  @Matches(/^[6-9]\d{9}$/, { message: 'Enter a valid 10-digit Indian mobile number.' })
  phone!: string

  @IsString()
  @MinLength(6)
  password!: string
}

export class LoginUserDto {
  @IsEmail()
  email!: string

  @IsString()
  @MinLength(1)
  password!: string
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string

  @IsOptional()
  @IsString()
  @Matches(/^[6-9]\d{9}$/, { message: 'Enter a valid 10-digit Indian mobile number.' })
  phone?: string
}

export class ChangeUserPasswordDto {
  @IsString()
  @MinLength(1)
  currentPassword!: string

  @IsString()
  @MinLength(6)
  newPassword!: string
}

export class AddAddressDto {
  @IsString()
  @MinLength(2)
  label!: string

  @IsString()
  @MinLength(2)
  name!: string

  @IsString()
  @Matches(/^[6-9]\d{9}$/, { message: 'Enter a valid 10-digit Indian mobile number.' })
  phone!: string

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

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean
}
