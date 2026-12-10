import { IsOptional, IsString } from 'class-validator';

export class CreateResumeDto {
  @IsString()
  @IsOptional()
  companyName?: string;

  @IsString()
  @IsOptional()
  jobTitle?: string;

  @IsString()
  @IsOptional()
  jobDescription?: string;
}
