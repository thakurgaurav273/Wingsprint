import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { CreateUserDto } from '../user/dto/create-user.dto';
import { User } from '../user/entities/user.entity';
import { BCRYPT_COST, UserService } from '../user/user.service';
import { JwtPayload } from './auth.guards';

export interface PublicUser {
  id: number;
  name: string;
  username: string;
  email: string;
  gender: string;
  profile?: string;
  role: User['role'];
}

@Injectable()
export class AuthService {
  /**
   * Compared against when the email is unknown, so response time doesn't
   * reveal which emails are registered.
   */
  private readonly dummyHash: Promise<string>;

  constructor(
    private readonly userService: UserService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {
    this.dummyHash = bcrypt.hash(randomUUID(), BCRYPT_COST);
  }

  async register(dto: CreateUserDto) {
    const user = await this.userService.create(dto);
    return {
      message: 'User registered successfully',
      user: toPublicUser(user),
    };
  }

  async login(email: string, password: string) {
    const user = await this.userService.findForLogin(email);
    const passwordOk = await bcrypt.compare(
      password,
      user?.password ?? (await this.dummyHash),
    );
    if (!user || !passwordOk || !user.isActive) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    return {
      user: toPublicUser(user),
      accessToken: await this.jwt.signAsync(payload),
      expiresIn: this.config.getOrThrow<string>('JWT_EXPIRES_IN'),
    };
  }
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    gender: user.gender,
    profile: user.profile ?? undefined,
    role: user.role,
  };
}
