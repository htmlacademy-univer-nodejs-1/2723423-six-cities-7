import {IsEnum, IsString, IsUrl, Length, Matches, ValidateIf} from 'class-validator';
import {UserType} from '../../../types/user.js';
import {LoginUserDto} from './login-user.dto.js';

export class CreateUserDto extends LoginUserDto {
  @IsString()
  @Length(1, 15)
  @Matches(/\S/)
  public name!: string;

  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @IsUrl({protocols: ['http', 'https'], 'require_protocol': true})
  @Matches(/\.(jpg|png)$/i)
  public avatar?: string;

  @IsEnum(UserType)
  public type!: UserType;
}
