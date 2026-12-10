import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class UpdateResumeDto {
  @IsString()
  @IsOptional()
  companyName?: string;

  @IsString()
  @IsOptional()
  jobTitle?: string;

  @IsString()
  @IsOptional()
  jobDescription?: string;

  @IsBoolean()
  @IsOptional()
  reanalyze?: boolean;
}
