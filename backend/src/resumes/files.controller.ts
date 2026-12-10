import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import * as path from 'node:path';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ResumesService } from './resumes.service';

@UseGuards(JwtAuthGuard)
@Controller('files')
export class FilesController {
  constructor(private readonly resumesService: ResumesService) {}

  @Get(':userId/:filename')
  serveFile(
    @Req() req: { user: { id: string } },
    @Param('userId') userId: string,
    @Param('filename') filename: string,
    @Res() res: Response,
  ) {
    if (req.user.id !== userId) {
      throw new ForbiddenException('Access denied');
    }

    const filePath = this.resumesService.resolveUserFilePath(userId, filename);
    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.pdf') {
      res.type('application/pdf');
    } else if (ext === '.png') {
      res.type('image/png');
    } else if (ext === '.jpg' || ext === '.jpeg') {
      res.type('image/jpeg');
    }

    return res.sendFile(filePath);
  }
}
