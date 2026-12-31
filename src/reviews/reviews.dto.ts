import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator'

export class CreateReviewDto {
  @IsString()
  @MinLength(1)
  productSlug!: string

  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number

  @IsString()
  @MinLength(3)
  @MaxLength(80)
  title!: string

  @IsString()
  @MinLength(15)
  @MaxLength(800)
  body!: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  city?: string
}
