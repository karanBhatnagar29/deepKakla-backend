import { Body, Controller, Get, Headers, Param, Patch, Post, Req, UseGuards } from '@nestjs/common'
import type { Request } from 'express'

import { CustomerJwtAuthGuard, JwtAuthGuard, type AuthenticatedRequest } from '../auth/jwt-auth.guard'
import { CreateOrderDto, UpdateAdminOrderDto, VerifyRazorpayPaymentDto } from './orders.dto'
import { OrdersService } from './orders.service'

type RawBodyRequest = Request & { rawBody?: Buffer }

@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  // --- Customer endpoints (require customer login JWT) ---

  @UseGuards(CustomerJwtAuthGuard)
  @Get('orders/my')
  myOrders(@Req() req: AuthenticatedRequest) {
    return this.orders.listCustomerOrders(req.user!.sub)
  }

  @UseGuards(CustomerJwtAuthGuard)
  @Post('orders/razorpay/create')
  createRazorpay(@Req() req: AuthenticatedRequest, @Body() body: CreateOrderDto) {
    return this.orders.createRazorpayOrder(req.user!.sub, body)
  }

  @UseGuards(CustomerJwtAuthGuard)
  @Post('orders/razorpay/verify')
  verifyRazorpay(@Req() req: AuthenticatedRequest, @Body() body: VerifyRazorpayPaymentDto) {
    return this.orders.verifyRazorpayPayment(req.user!.sub, body)
  }

  @UseGuards(CustomerJwtAuthGuard)
  @Post('orders/cod')
  createCod(@Req() req: AuthenticatedRequest, @Body() body: CreateOrderDto) {
    return this.orders.createCodOrder(req.user!.sub, body)
  }

  // --- Public tracking & verified Razorpay webhook ---

  @Get('orders/track/:orderNumber')
  track(@Param('orderNumber') orderNumber: string) {
    return this.orders.trackOrder(orderNumber)
  }

  @Post('orders/razorpay/webhook')
  webhook(
    @Req() req: RawBodyRequest,
    @Headers('x-razorpay-signature') signature?: string,
  ) {
    return this.orders.handleRazorpayWebhook(req.rawBody, signature)
  }

  // --- Admin order management (require admin JWT) ---

  @UseGuards(JwtAuthGuard)
  @Get('admin/orders')
  adminListOrders() {
    return this.orders.listAllAdminOrders()
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/orders/:id')
  adminUpdateOrder(@Param('id') id: string, @Body() body: UpdateAdminOrderDto) {
    return this.orders.updateAdminOrder(id, body)
  }
}
