import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateResumeDto } from './dto/create-resume.dto';
import { UpdateResumeDto } from './dto/update-resume.dto';
import { ResumesService } from './resumes.service';

@UseGuards(JwtAuthGuard)
@Controller('resumes')
export class ResumesController {
  constructor(private readonly resumesService: ResumesService) {}

  @Post()
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'resume', maxCount: 1 },
        { name: 'image', maxCount: 1 },
      ],
      {
        storage: memoryStorage(),
        limits: { fileSize: 25 * 1024 * 1024 },
      },
    ),
  )
  create(
    @Req() req: { user: { id: string } },
    @Body() dto: CreateResumeDto,
    @UploadedFiles()
    files: {
      resume?: Express.Multer.File[];
      image?: Express.Multer.File[];
    },
  ) {
    return this.resumesService.create(
      req.user.id,
      dto,
      files?.resume?.[0],
      files?.image?.[0],
    );
  }

  @Get()
  findAll(@Req() req: { user: { id: string } }) {
    return this.resumesService.findAll(req.user.id);
  }

  @Get(':id')
  findOne(@Req() req: { user: { id: string } }, @Param('id') id: string) {
    return this.resumesService.findOne(req.user.id, id);
  }

  @Patch(':id')
  update(
    @Req() req: { user: { id: string } },
    @Param('id') id: string,
    @Body() dto: UpdateResumeDto,
  ) {
    return this.resumesService.update(req.user.id, id, dto);
  }

  @Delete(':id')
  remove(@Req() req: { user: { id: string } }, @Param('id') id: string) {
    return this.resumesService.remove(req.user.id, id);
  }

  @Delete()
  wipeAll(@Req() req: { user: { id: string } }) {
    return this.resumesService.wipeAll(req.user.id);
  }
}
