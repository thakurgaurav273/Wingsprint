import { Transform } from 'class-transformer';
import {
  IsAlphanumeric,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const passwordRegEx =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,20}$/;

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateUserDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MinLength(2, { message: 'Name must have at least 2 characters.' })
  @MaxLength(30)
  name: string;

  @Transform(trim)
  @IsNotEmpty()
  @MinLength(3, { message: 'Username must have at least 3 characters.' })
  @MaxLength(15)
  @IsAlphanumeric(undefined, {
    message: 'Username may only contain letters and numbers.',
  })
  username: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsNotEmpty()
  @IsEmail(undefined, { message: 'Please provide a valid email.' })
  @MaxLength(40)
  email: string;

  @Transform(trim)
  @IsString()
  @Matches(/^\+?[0-9]{7,14}$/, {
    message: 'Please provide a valid phone number (digits only).',
  })
  mobile: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  profile?: string;

  @IsInt()
  @Min(18)
  @Max(120)
  age: number;

  @IsString()
  @Matches(passwordRegEx, {
    message:
      'Password must be 8-20 characters with an uppercase letter, a lowercase letter, a number and a special character (@$!%*?&).',
  })
  password: string;

  @IsIn(['female', 'male', 'others'])
  gender: string;
}
