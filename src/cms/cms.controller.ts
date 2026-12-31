import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'

import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import {
  CreateCommissionDto,
  CreateContactDto,
  MoveItemDto,
  UpdateAnnouncementsDto,
  UpdateCommissionStatusDto,
  UpdateInquiryStatusDto,
  ValidateCouponDto,
} from './cms.dto'
import { CmsService } from './cms.service'
import type {
  CMSArtist,
  CMSCategory,
  CMSCoupon,
  CMSData,
  CMSFaq,
  CMSProduct,
  CMSReview,
  CMSTestimonial,
  SectionVisibility,
  SiteSettings,
} from './cms.types'

@Controller()
export class CmsController {
  constructor(private readonly cms: CmsService) {}

  // ================= PUBLIC STOREFRONT ENDPOINTS =================

  @Get('cms')
  getPublicCms() {
    return this.cms.getPublicCms()
  }

  @Get('cms/settings')
  getPublicSettings() {
    return this.cms.getPublicCms().settings
  }

  @Get('cms/categories')
  getPublicCategories() {
    return this.cms.getPublicCms().categories
  }

  @Get('cms/artists')
  getPublicArtists() {
    return this.cms.getPublicCms().artists
  }

  @Get('cms/products')
  getPublicProducts(
    @Query('category') category?: string,
    @Query('artist') artist?: string,
    @Query('q') q?: string,
    @Query('sort') sort?: string,
  ) {
    return this.cms.listPublicProducts({ category, artist, q, sort })
  }

  @Get('cms/products/:slug')
  getPublicProduct(@Param('slug') slug: string) {
    return this.cms.getPublicProduct(slug)
  }

  @Post('cms/coupons/validate')
  validateCoupon(@Body() dto: ValidateCouponDto) {
    return this.cms.validateCoupon(dto.code, dto.subtotal)
  }

  @Post('cms/contact')
  createContact(@Body() dto: CreateContactDto) {
    return this.cms.createInquiry(dto)
  }

  @Post('cms/commissions')
  createCommission(@Body() dto: CreateCommissionDto) {
    return this.cms.createCommission(dto)
  }

  // ================= PROTECTED ADMIN ENDPOINTS =================

  @UseGuards(JwtAuthGuard)
  @Get('admin/cms')
  getAdminCms() {
    return this.cms.getAdminCms()
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/stats')
  getStats() {
    return this.cms.getStats()
  }

  @UseGuards(JwtAuthGuard)
  @Put('admin/settings')
  updateSettings(@Body() body: Partial<SiteSettings>) {
    return this.cms.updateSettings(body)
  }

  @UseGuards(JwtAuthGuard)
  @Put('admin/sections')
  updateSections(@Body() body: Partial<SectionVisibility>) {
    return this.cms.updateSections(body)
  }

  @UseGuards(JwtAuthGuard)
  @Put('admin/announcements')
  updateAnnouncements(@Body() dto: UpdateAnnouncementsDto) {
    return this.cms.updateAnnouncements(dto.announcements)
  }

  // Products
  @UseGuards(JwtAuthGuard)
  @Post('admin/products')
  createProduct(@Body() body: Partial<CMSProduct>) {
    return this.cms.createProduct(body)
  }

  @UseGuards(JwtAuthGuard)
  @Put('admin/products/:id')
  updateProduct(@Param('id') id: string, @Body() body: Partial<CMSProduct>) {
    return this.cms.updateProduct(id, body)
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/products/:id/toggle')
  toggleProduct(@Param('id') id: string) {
    return this.cms.toggleProduct(id)
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/products/:id/duplicate')
  duplicateProduct(@Param('id') id: string) {
    return this.cms.duplicateProduct(id)
  }

  @UseGuards(JwtAuthGuard)
  @Delete('admin/products/:id')
  deleteProduct(@Param('id') id: string) {
    return this.cms.deleteProduct(id)
  }

  // Categories
  @UseGuards(JwtAuthGuard)
  @Post('admin/categories')
  createCategory(@Body() body: Partial<CMSCategory>) {
    return this.cms.createCategory(body)
  }

  @UseGuards(JwtAuthGuard)
  @Put('admin/categories/:id')
  updateCategory(@Param('id') id: string, @Body() body: Partial<CMSCategory>) {
    return this.cms.updateCategory(id, body)
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/categories/:id/toggle')
  toggleCategory(@Param('id') id: string) {
    return this.cms.toggleCategory(id)
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/categories/:id/move')
  moveCategory(@Param('id') id: string, @Body() dto: MoveItemDto) {
    return this.cms.moveCategory(id, dto.direction)
  }

  @UseGuards(JwtAuthGuard)
  @Delete('admin/categories/:id')
  deleteCategory(@Param('id') id: string) {
    return this.cms.deleteCategory(id)
  }

  // Artists
  @UseGuards(JwtAuthGuard)
  @Post('admin/artists')
  createArtist(@Body() body: Partial<CMSArtist>) {
    return this.cms.createArtist(body)
  }

  @UseGuards(JwtAuthGuard)
  @Put('admin/artists/:slug')
  updateArtist(@Param('slug') slug: string, @Body() body: Partial<CMSArtist>) {
    return this.cms.updateArtist(slug, body)
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/artists/:slug/toggle')
  toggleArtist(@Param('slug') slug: string) {
    return this.cms.toggleArtist(slug)
  }

  @UseGuards(JwtAuthGuard)
  @Delete('admin/artists/:slug')
  deleteArtist(@Param('slug') slug: string) {
    return this.cms.deleteArtist(slug)
  }

  // Custom Studio
  @UseGuards(JwtAuthGuard)
  @Put('admin/custom-studio')
  replaceCustomStudio(@Body() body: CMSData['customStudio']) {
    return this.cms.replaceCustomStudio(body)
  }

  // Reviews
  @UseGuards(JwtAuthGuard)
  @Post('admin/reviews')
  createReview(@Body() body: CMSReview) {
    return this.cms.upsertReview(body)
  }

  @UseGuards(JwtAuthGuard)
  @Put('admin/reviews/:id')
  updateReview(@Param('id') id: string, @Body() body: CMSReview) {
    return this.cms.upsertReview({ ...body, id })
  }

  @UseGuards(JwtAuthGuard)
  @Delete('admin/reviews/:id')
  deleteReview(@Param('id') id: string) {
    return this.cms.deleteReview(id)
  }

  // Testimonials
  @UseGuards(JwtAuthGuard)
  @Post('admin/testimonials')
  createTestimonial(@Body() body: CMSTestimonial) {
    return this.cms.upsertTestimonial(body)
  }

  @UseGuards(JwtAuthGuard)
  @Put('admin/testimonials/:id')
  updateTestimonial(@Param('id') id: string, @Body() body: CMSTestimonial) {
    return this.cms.upsertTestimonial({ ...body, id })
  }

  @UseGuards(JwtAuthGuard)
  @Delete('admin/testimonials/:id')
  deleteTestimonial(@Param('id') id: string) {
    return this.cms.deleteTestimonial(id)
  }

  // Coupons
  @UseGuards(JwtAuthGuard)
  @Post('admin/coupons')
  createCoupon(@Body() body: CMSCoupon) {
    return this.cms.upsertCoupon(body)
  }

  @UseGuards(JwtAuthGuard)
  @Put('admin/coupons/:code')
  updateCoupon(@Param('code') code: string, @Body() body: CMSCoupon) {
    return this.cms.upsertCoupon(body, code)
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/coupons/:code/toggle')
  toggleCoupon(@Param('code') code: string) {
    return this.cms.toggleCoupon(code)
  }

  @UseGuards(JwtAuthGuard)
  @Delete('admin/coupons/:code')
  deleteCoupon(@Param('code') code: string) {
    return this.cms.deleteCoupon(code)
  }

  // FAQs
  @UseGuards(JwtAuthGuard)
  @Post('admin/faqs')
  createFaq(@Body() body: CMSFaq) {
    return this.cms.upsertFaq(body)
  }

  @UseGuards(JwtAuthGuard)
  @Put('admin/faqs/:id')
  updateFaq(@Param('id') id: string, @Body() body: CMSFaq) {
    return this.cms.upsertFaq({ ...body, id })
  }

  @UseGuards(JwtAuthGuard)
  @Delete('admin/faqs/:id')
  deleteFaq(@Param('id') id: string) {
    return this.cms.deleteFaq(id)
  }

  // Inbox: Contact Inquiries
  @UseGuards(JwtAuthGuard)
  @Get('admin/inquiries')
  listInquiries() {
    return this.cms.listInquiries()
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/inquiries/:id')
  updateInquiry(@Param('id') id: string, @Body() dto: UpdateInquiryStatusDto) {
    return this.cms.updateInquiryStatus(id, dto.status)
  }

  @UseGuards(JwtAuthGuard)
  @Delete('admin/inquiries/:id')
  deleteInquiry(@Param('id') id: string) {
    return this.cms.deleteInquiry(id)
  }

  // Inbox: Custom Commissions
  @UseGuards(JwtAuthGuard)
  @Get('admin/commissions')
  listCommissions() {
    return this.cms.listCommissions()
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/commissions/:id')
  updateCommission(@Param('id') id: string, @Body() dto: UpdateCommissionStatusDto) {
    return this.cms.updateCommissionStatus(id, dto.status)
  }

  @UseGuards(JwtAuthGuard)
  @Delete('admin/commissions/:id')
  deleteCommission(@Param('id') id: string) {
    return this.cms.deleteCommission(id)
  }

  // Backup / Import / Reset
  @UseGuards(JwtAuthGuard)
  @Get('admin/export')
  exportCms() {
    return this.cms.exportCms()
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/import')
  importCms(@Body() body: Partial<CMSData>) {
    return this.cms.importCms(body)
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/reset')
  resetCms() {
    return this.cms.resetCms()
  }
}
