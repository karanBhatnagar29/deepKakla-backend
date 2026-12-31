import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common'

import { ChangePasswordDto, LoginDto } from './auth.dto'
import { AuthService } from './auth.service'
import { type AuthenticatedRequest, JwtAuthGuard } from './jwt-auth.guard'

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password)
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@Req() req: AuthenticatedRequest) {
    return this.auth.getProfile(req.user!.sub)
  }

  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  changePassword(@Req() req: AuthenticatedRequest, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(req.user!.sub, dto.currentPassword, dto.newPassword)
  }
}
