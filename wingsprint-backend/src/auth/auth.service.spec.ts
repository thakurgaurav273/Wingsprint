import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { User, UserRole } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let users: jest.Mocked<Pick<UserService, 'create' | 'findForLogin'>>;
  let jwt: jest.Mocked<Pick<JwtService, 'signAsync'>>;
  let passwordHash: string;

  const baseUser = (): User =>
    ({
      id: 7,
      name: 'Asha',
      username: 'asha',
      email: 'asha@example.com',
      mobile: '9876543210',
      age: 30,
      gender: 'female',
      role: UserRole.USER,
      isActive: true,
      password: passwordHash,
      createdAt: new Date(),
      updatedAt: new Date(),
    }) as User;

  beforeAll(async () => {
    passwordHash = await bcrypt.hash('Correct#1', 4);
  });

  beforeEach(() => {
    users = { create: jest.fn(), findForLogin: jest.fn() };
    jwt = { signAsync: jest.fn().mockResolvedValue('signed.jwt.token') };
    const config = {
      getOrThrow: jest.fn().mockReturnValue('1h'),
    } as unknown as ConfigService;
    service = new AuthService(
      users as unknown as UserService,
      jwt as unknown as JwtService,
      config,
    );
  });

  describe('login', () => {
    it('returns a token and a public user without the password', async () => {
      users.findForLogin.mockResolvedValue(baseUser());

      const result = await service.login('asha@example.com', 'Correct#1');

      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.expiresIn).toBe('1h');
      expect(result.user).toEqual({
        id: 7,
        name: 'Asha',
        username: 'asha',
        email: 'asha@example.com',
        gender: 'female',
        profile: undefined,
        role: UserRole.USER,
      });
      expect(JSON.stringify(result)).not.toContain(passwordHash);
    });

    it('signs only the subject, email and role', async () => {
      users.findForLogin.mockResolvedValue(baseUser());
      await service.login('asha@example.com', 'Correct#1');
      expect(jwt.signAsync).toHaveBeenCalledWith({
        sub: 7,
        email: 'asha@example.com',
        role: UserRole.USER,
      });
    });

    it('rejects a wrong password with a generic message', async () => {
      users.findForLogin.mockResolvedValue(baseUser());
      await expect(
        service.login('asha@example.com', 'Wrong#1'),
      ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
      expect(jwt.signAsync).not.toHaveBeenCalled();
    });

    it('rejects an unknown email with the same generic message', async () => {
      users.findForLogin.mockResolvedValue(null);
      await expect(
        service.login('nobody@example.com', 'Correct#1'),
      ).rejects.toThrow(UnauthorizedException);
      expect(jwt.signAsync).not.toHaveBeenCalled();
    });

    it('rejects a deactivated account even with the right password', async () => {
      users.findForLogin.mockResolvedValue({ ...baseUser(), isActive: false });
      await expect(
        service.login('asha@example.com', 'Correct#1'),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('register', () => {
    it('returns the created user without the password hash', async () => {
      users.create.mockResolvedValue(baseUser());
      const result = await service.register({} as never);
      expect(result.message).toBe('User registered successfully');
      expect(result.user).not.toHaveProperty('password');
      expect(result.user.role).toBe(UserRole.USER);
    });
  });
});
