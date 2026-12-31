import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import type { Request } from 'express'

export interface JwtPayload {
  sub: string
  email: string
  name: string
  role: 'admin' | 'customer'
}

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const header = request.headers.authorization
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing Bearer token')
    }
    const token = header.slice(7).trim()
    if (!token) {
      throw new UnauthorizedException('Empty Bearer token')
    }
    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token)
      if (payload.role !== 'admin') {
        throw new UnauthorizedException('Admin access required')
      }
      request.user = payload
      return true
    } catch {
      throw new UnauthorizedException('Invalid or expired admin token')
    }
  }
}

@Injectable()
export class CustomerJwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const header = request.headers.authorization
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedException('Please sign in to continue')
    }
    const token = header.slice(7).trim()
    if (!token) {
      throw new UnauthorizedException('Empty Bearer token')
    }
    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token)
      if (payload.role !== 'customer') {
        throw new UnauthorizedException('Customer account required')
      }
      request.user = payload
      return true
    } catch {
      throw new UnauthorizedException('Your session expired. Please sign in again.')
    }
  }
}
