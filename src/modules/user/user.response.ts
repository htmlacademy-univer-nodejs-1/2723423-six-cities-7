import {Expose, plainToInstance} from 'class-transformer';
import {HydratedDocument} from 'mongoose';
import {UserType} from '../../types/user.js';
import {UserDocument} from './user.model.js';

export class UserResponse {
  @Expose() public id!: string;
  @Expose() public name!: string;
  @Expose() public email!: string;
  @Expose() public avatar!: string;
  @Expose() public type!: UserType;

  public static from(user: HydratedDocument<UserDocument>): UserResponse {
    return plainToInstance(UserResponse, {
      ...user.toObject(),
      id: user.id,
      avatar: user.avatar || '/assets/default-avatar.svg',
    }, {excludeExtraneousValues: true});
  }
}
