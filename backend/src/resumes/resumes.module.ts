import { Module } from '@nestjs/common';
import { AnalyzerModule } from '../analyzer/analyzer.module';
import { StorageModule } from '../storage/storage.module';
import { FilesController } from './files.controller';
import { ResumesController } from './resumes.controller';
import { ResumesService } from './resumes.service';

@Module({
  imports: [AnalyzerModule, StorageModule],
  controllers: [ResumesController, FilesController],
  providers: [ResumesService],
})
export class ResumesModule {}
