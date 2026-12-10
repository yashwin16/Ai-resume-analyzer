import { Module } from '@nestjs/common';
import { AnalyzerModule } from './analyzer/analyzer.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { ResumesModule } from './resumes/resumes.module';

@Module({
  imports: [DatabaseModule, AuthModule, AnalyzerModule, ResumesModule],
})
export class AppModule {}
