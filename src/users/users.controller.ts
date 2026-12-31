import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common'

import { CustomerJwtAuthGuard, type AuthenticatedRequest } from '../auth/jwt-auth.guard'
import {
  AddAddressDto,
  ChangeUserPasswordDto,
  LoginUserDto,
  RegisterUserDto,
  UpdateProfileDto,
} from './users.dto'
import { UsersService } from './users.service'

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post('register')
  register(@Body() body: RegisterUserDto) {
    return this.users.register(body)
  }

  @Post('login')
  login(@Body() body: LoginUserDto) {
    return this.users.login(body)
  }

  @UseGuards(CustomerJwtAuthGuard)
  @Get('me')
  me(@Req() req: AuthenticatedRequest) {
    return this.users.getById(req.user!.sub)
  }

  @UseGuards(CustomerJwtAuthGuard)
  @Patch('me')
  updateProfile(@Req() req: AuthenticatedRequest, @Body() body: UpdateProfileDto) {
    return this.users.updateProfile(req.user!.sub, body)
  }

  @UseGuards(CustomerJwtAuthGuard)
  @Post('change-password')
  changePassword(@Req() req: AuthenticatedRequest, @Body() body: ChangeUserPasswordDto) {
    return this.users.changePassword(req.user!.sub, body)
  }

  @UseGuards(CustomerJwtAuthGuard)
  @Post('addresses')
  addAddress(@Req() req: AuthenticatedRequest, @Body() body: AddAddressDto) {
    return this.users.addAddress(req.user!.sub, body)
  }

  @UseGuards(CustomerJwtAuthGuard)
  @Delete('addresses/:id')
  removeAddress(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.users.removeAddress(req.user!.sub, id)
  }

  @UseGuards(CustomerJwtAuthGuard)
  @Patch('addresses/:id/default')
  setDefaultAddress(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.users.setDefaultAddress(req.user!.sub, id)
  }
}
