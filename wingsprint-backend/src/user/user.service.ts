import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { CreateUserDto } from './dto/create-user.dto';
import { User } from './entities/user.entity';

export const BCRYPT_COST = 12;

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User) private readonly userRepository: Repository<User>,
  ) {}

  async create(dto: CreateUserDto): Promise<User> {
    const email = dto.email.trim().toLowerCase();
    if (await this.findOneByEmail(email)) {
      throw new ConflictException({
        code: 'EMAIL_TAKEN',
        message: 'An account with this email already exists',
      });
    }
    const usernameTaken = await this.userRepository
      .createQueryBuilder('u')
      .where('lower(u.username) = lower(:username)', {
        username: dto.username,
      })
      .getExists();
    if (usernameTaken) {
      throw new ConflictException({
        code: 'USERNAME_TAKEN',
        message: 'This username is already taken',
      });
    }

    const user = this.userRepository.create({
      name: dto.name,
      username: dto.username,
      email,
      mobile: dto.mobile,
      profile: dto.profile ?? undefined,
      age: dto.age,
      gender: dto.gender,
      password: await bcrypt.hash(dto.password, BCRYPT_COST),
    });
    const saved = await this.userRepository.save(user);
    // Re-read so the response never carries the password hash.
    return this.findOne(saved.id);
  }

  findAll(): Promise<User[]> {
    return this.userRepository.find({ order: { id: 'ASC' } });
  }

  async findOne(id: number): Promise<User> {
    const user = await this.userRepository.findOneBy({ id });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  /** Case-insensitive lookup. Never includes the password. */
  findOneByEmail(email: string): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('u')
      .where('lower(u.email) = lower(:email)', { email: email.trim() })
      .getOne();
  }

  /** The only query that loads the password hash. Used by login. */
  findForLogin(email: string): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('u')
      .addSelect('u.password')
      .where('lower(u.email) = lower(:email)', { email: email.trim() })
      .getOne();
  }

  async remove(id: number): Promise<void> {
    const result = await this.userRepository.delete(id);
    if (!result.affected) throw new NotFoundException('User not found');
  }
}
