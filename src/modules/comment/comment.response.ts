import {Expose, plainToInstance, Type} from 'class-transformer';
import {HydratedDocument} from 'mongoose';
import {UserResponse} from '../user/user.response.js';
import {CommentDocument} from './comment.model.js';

export class CommentResponse {
  @Expose() public id!: string;
  @Expose() public text!: string;
  @Expose() public publishedAt!: Date;
  @Expose() public rating!: number;
  @Expose() @Type(() => UserResponse) public author!: UserResponse;

  public static from(comment: HydratedDocument<CommentDocument>, author: UserResponse): CommentResponse {
    return plainToInstance(CommentResponse, {...comment.toObject(), id: comment.id, author}, {excludeExtraneousValues: true});
  }
}
