import { ConflictException, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { CreateUserDto } from './dto/create-user.dto';
import { User } from './entities/user.entity';
import { UserService } from './user.service';

function queryBuilderReturning(result: { one?: unknown; exists?: boolean }) {
  const qb = {
    where: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(result.one ?? null),
    getExists: jest.fn().mockResolvedValue(result.exists ?? false),
  };
  return qb;
}

describe('UserService', () => {
  let repo: {
    createQueryBuilder: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    findOneBy: jest.Mock;
    delete: jest.Mock;
    find: jest.Mock;
  };
  let service: UserService;

  const dto: CreateUserDto = {
    name: 'Ravi',
    username: 'ravi',
    email: '  Ravi@Example.COM ',
    mobile: '9876543210',
    age: 28,
    gender: 'male',
    password: 'Secret#123',
  };

  beforeEach(() => {
    repo = {
      createQueryBuilder: jest.fn(),
      create: jest.fn((u: Partial<User>) => u as User),
      save: jest.fn((u: Partial<User>) =>
        Promise.resolve({ ...u, id: 11 } as User),
      ),
      findOneBy: jest.fn(),
      delete: jest.fn(),
      find: jest.fn(),
    };
    service = new UserService(repo as unknown as Repository<User>);
  });

  describe('create', () => {
    it('lowercases the email, hashes the password and returns the re-read user', async () => {
      repo.createQueryBuilder
        .mockReturnValueOnce(queryBuilderReturning({ one: null }) as never) // email lookup
        .mockReturnValueOnce(queryBuilderReturning({ exists: false }) as never); // username
      const stored = { id: 11, email: 'ravi@example.com' } as User;
      repo.findOneBy.mockResolvedValue(stored);

      const result = await service.create({ ...dto });

      const saved = repo.save.mock.calls[0][0] as User;
      expect(saved.email).toBe('ravi@example.com');
      expect(saved.password).not.toBe(dto.password);
      expect(await bcrypt.compare(dto.password, saved.password)).toBe(true);
      expect(repo.findOneBy).toHaveBeenCalledWith({ id: 11 });
      expect(result).toBe(stored);
    });

    it('returns 409 when the email is already registered (any case)', async () => {
      repo.createQueryBuilder.mockReturnValueOnce(
        queryBuilderReturning({ one: { id: 1 } }) as never,
      );
      await expect(service.create({ ...dto })).rejects.toThrow(
        ConflictException,
      );
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('returns 409 when the username is taken', async () => {
      repo.createQueryBuilder
        .mockReturnValueOnce(queryBuilderReturning({ one: null }) as never)
        .mockReturnValueOnce(queryBuilderReturning({ exists: true }) as never);
      await expect(service.create({ ...dto })).rejects.toThrow(
        ConflictException,
      );
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  it('findForLogin is the only lookup that selects the password', async () => {
    const qb = queryBuilderReturning({ one: null });
    repo.createQueryBuilder.mockReturnValue(qb as never);

    await service.findOneByEmail('a@b.c');
    expect(qb.addSelect).not.toHaveBeenCalled();

    await service.findForLogin('a@b.c');
    expect(qb.addSelect).toHaveBeenCalledWith('u.password');
  });

  it('findOne throws 404 for a missing user', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
  });

  it('remove throws 404 when nothing was deleted', async () => {
    repo.delete.mockResolvedValue({ affected: 0, raw: [] });
    await expect(service.remove(99)).rejects.toThrow(NotFoundException);
  });
});
