import {IsInt, IsString, Length, Matches, Max, Min} from 'class-validator';

export class CreateCommentDto {
  @IsString()
  @Length(5, 1024)
  @Matches(/\S/)
  public text!: string;

  @IsInt()
  @Min(1)
  @Max(5)
  public rating!: number;
}
