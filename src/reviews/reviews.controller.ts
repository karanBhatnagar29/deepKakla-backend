import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common'

import { CustomerJwtAuthGuard, JwtAuthGuard, type AuthenticatedRequest } from '../auth/jwt-auth.guard'
import { CreateReviewDto } from './reviews.dto'
import { ReviewsService } from './reviews.service'

@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get('reviews')
  listAll() {
    return this.reviews.listAll()
  }

  @Get('reviews/product/:slug')
  listForProduct(@Param('slug') slug: string) {
    return this.reviews.listForProduct(slug)
  }

  @UseGuards(CustomerJwtAuthGuard)
  @Get('reviews/eligibility/:slug')
  eligibility(@Req() req: AuthenticatedRequest, @Param('slug') slug: string) {
    return this.reviews.checkEligibility(req.user!.sub, slug)
  }

  @UseGuards(CustomerJwtAuthGuard)
  @Post('reviews')
  create(@Req() req: AuthenticatedRequest, @Body() body: CreateReviewDto) {
    return this.reviews.create(req.user!.sub, body)
  }

  @UseGuards(JwtAuthGuard)
  @Delete('admin/verified-reviews/:id')
  remove(@Param('id') id: string) {
    return this.reviews.deleteByAdmin(id)
  }
}
