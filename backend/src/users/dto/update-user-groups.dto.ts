import { ArrayUnique, IsArray, IsOptional, IsString } from 'class-validator';

export class ApproveUserDto {
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  groupIds?: string[];
}

export class UpdateUserGroupsDto {
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  groupIds: string[];
}
