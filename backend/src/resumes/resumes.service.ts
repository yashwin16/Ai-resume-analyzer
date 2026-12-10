import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { AnalyzerService, Feedback } from '../analyzer/analyzer.service';
import { DatabaseService } from '../database/database.service';
import { CloudinaryService } from '../storage/cloudinary.service';
import { CreateResumeDto } from './dto/create-resume.dto';
import { UpdateResumeDto } from './dto/update-resume.dto';

export interface ResumeResponse {
  id: string;
  userId: string;
  companyName: string;
  jobTitle: string;
  jobDescription: string;
  resumePath: string;
  imagePath: string;
  feedback: Feedback;
  createdAt: string;
  updatedAt: string;
}

interface ResumeRow extends ResumeResponse {
  extractedText: string;
}

@Injectable()
export class ResumesService {
  private readonly uploadsRoot = path.resolve(process.cwd(), 'uploads');

  constructor(
    private readonly db: DatabaseService,
    private readonly analyzer: AnalyzerService,
    private readonly cloudinary: CloudinaryService,
  ) {
    if (!fs.existsSync(this.uploadsRoot)) {
      fs.mkdirSync(this.uploadsRoot, { recursive: true });
    }
  }

  async create(
    userId: string,
    dto: CreateResumeDto,
    resumeFile: Express.Multer.File | undefined,
    imageFile: Express.Multer.File | undefined,
  ): Promise<ResumeResponse> {
    if (!resumeFile) {
      throw new BadRequestException('Resume PDF file is required');
    }

    const id = crypto.randomUUID();
    let resumeApiPath = '';
    let imageApiPath = '';

    if (this.cloudinary.isConfigured()) {
      const folder = `resumind/${userId}`;
      resumeApiPath = await this.cloudinary.uploadBuffer({
        buffer: resumeFile.buffer,
        folder,
        publicId: `${id}.pdf`,
        resourceType: 'raw',
      });

      if (imageFile) {
        imageApiPath = await this.cloudinary.uploadBuffer({
          buffer: imageFile.buffer,
          folder,
          publicId: id,
          resourceType: 'image',
          format: 'png',
        });
      }
    } else {
      const userDir = path.join(this.uploadsRoot, userId);
      if (!fs.existsSync(userDir)) {
        fs.mkdirSync(userDir, { recursive: true });
      }

      const pdfFilename = `${id}.pdf`;
      fs.writeFileSync(path.join(userDir, pdfFilename), resumeFile.buffer);
      resumeApiPath = `/api/files/${userId}/${pdfFilename}`;

      if (imageFile) {
        const ext = path.extname(imageFile.originalname) || '.png';
        const imageFilename = `${id}${ext}`;
        fs.writeFileSync(path.join(userDir, imageFilename), imageFile.buffer);
        imageApiPath = `/api/files/${userId}/${imageFilename}`;
      }
    }

    const extractedText = await this.analyzer.extractPdfText(resumeFile.buffer);
    const companyName = (dto.companyName || '').trim();
    const jobTitle = (dto.jobTitle || '').trim();
    const jobDescription = (dto.jobDescription || '').trim();

    const feedback = await this.analyzer.analyzeResume({
      resumeText: extractedText,
      jobTitle,
      jobDescription,
      pdfBuffer: resumeFile.buffer,
      imageBuffer: imageFile?.buffer,
    });

    const now = new Date().toISOString();

    await this.db.query(
      `INSERT INTO resumes
        (id, user_id, company_name, job_title, job_description, resume_path, image_path, extracted_text, feedback, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)`,
      [
        id,
        userId,
        companyName,
        jobTitle,
        jobDescription,
        resumeApiPath,
        imageApiPath,
        extractedText,
        JSON.stringify(feedback),
        now,
        now,
      ],
    );

    return {
      id,
      userId,
      companyName,
      jobTitle,
      jobDescription,
      resumePath: resumeApiPath,
      imagePath: imageApiPath,
      feedback,
      createdAt: now,
      updatedAt: now,
    };
  }

  async findAll(userId: string): Promise<ResumeResponse[]> {
    const result = await this.db.query<ResumeResponse>(
      `SELECT
        id,
        user_id AS "userId",
        company_name AS "companyName",
        job_title AS "jobTitle",
        job_description AS "jobDescription",
        resume_path AS "resumePath",
        image_path AS "imagePath",
        feedback,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
       FROM resumes
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId],
    );

    return result.rows;
  }

  async findOne(userId: string, id: string): Promise<ResumeResponse> {
    const result = await this.db.query<ResumeResponse>(
      `SELECT
        id,
        user_id AS "userId",
        company_name AS "companyName",
        job_title AS "jobTitle",
        job_description AS "jobDescription",
        resume_path AS "resumePath",
        image_path AS "imagePath",
        feedback,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
       FROM resumes
       WHERE id = $1 AND user_id = $2`,
      [id, userId],
    );

    const row = result.rows[0];
    if (!row) {
      throw new NotFoundException('Resume not found');
    }

    return row;
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateResumeDto,
  ): Promise<ResumeResponse> {
    const result = await this.db.query<ResumeRow>(
      `SELECT
        id,
        user_id AS "userId",
        company_name AS "companyName",
        job_title AS "jobTitle",
        job_description AS "jobDescription",
        resume_path AS "resumePath",
        image_path AS "imagePath",
        extracted_text AS "extractedText",
        feedback,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
       FROM resumes
       WHERE id = $1 AND user_id = $2`,
      [id, userId],
    );

    const existing = result.rows[0];
    if (!existing) {
      throw new NotFoundException('Resume not found');
    }

    const companyName =
      dto.companyName !== undefined
        ? dto.companyName.trim()
        : existing.companyName;
    const jobTitle =
      dto.jobTitle !== undefined ? dto.jobTitle.trim() : existing.jobTitle;
    const jobDescription =
      dto.jobDescription !== undefined
        ? dto.jobDescription.trim()
        : existing.jobDescription;

    let feedback = existing.feedback;
    if (dto.reanalyze) {
      const [pdfBuffer, imageBuffer] = await Promise.all([
        this.readFileBuffer(existing.resumePath),
        this.readFileBuffer(existing.imagePath),
      ]);
      const resumeText =
        existing.extractedText ||
        (pdfBuffer ? await this.analyzer.extractPdfText(pdfBuffer) : '');
      feedback = await this.analyzer.analyzeResume({
        resumeText,
        jobTitle,
        jobDescription,
        pdfBuffer,
        imageBuffer,
      });
    }

    const updatedAt = new Date().toISOString();

    await this.db.query(
      `UPDATE resumes
       SET company_name = $1, job_title = $2, job_description = $3, feedback = $4::jsonb, updated_at = $5
       WHERE id = $6 AND user_id = $7`,
      [
        companyName,
        jobTitle,
        jobDescription,
        JSON.stringify(feedback),
        updatedAt,
        id,
        userId,
      ],
    );

    return {
      id: existing.id,
      userId: existing.userId,
      companyName,
      jobTitle,
      jobDescription,
      resumePath: existing.resumePath,
      imagePath: existing.imagePath,
      feedback,
      createdAt: existing.createdAt,
      updatedAt,
    };
  }

  async remove(userId: string, id: string): Promise<{ deleted: boolean }> {
    const result = await this.db.query<{
      resumePath: string;
      imagePath: string;
    }>(
      `SELECT resume_path AS "resumePath", image_path AS "imagePath"
       FROM resumes
       WHERE id = $1 AND user_id = $2`,
      [id, userId],
    );

    const existing = result.rows[0];
    if (!existing) {
      throw new NotFoundException('Resume not found');
    }

    await this.db.query('DELETE FROM resumes WHERE id = $1 AND user_id = $2', [
      id,
      userId,
    ]);

    await this.deleteStoredFile(existing.resumePath, 'raw');
    await this.deleteStoredFile(existing.imagePath, 'image');

    return { deleted: true };
  }

  async wipeAll(userId: string): Promise<{ deletedCount: number }> {
    const existingRows = await this.db.query<{
      resumePath: string;
      imagePath: string;
    }>(
      `SELECT resume_path AS "resumePath", image_path AS "imagePath"
       FROM resumes
       WHERE user_id = $1`,
      [userId],
    );

    const result = await this.db.query(
      'DELETE FROM resumes WHERE user_id = $1',
      [userId],
    );

    await Promise.all(
      existingRows.rows.flatMap((row) => [
        this.deleteStoredFile(row.resumePath, 'raw'),
        this.deleteStoredFile(row.imagePath, 'image'),
      ]),
    );

    const userDir = path.join(this.uploadsRoot, userId);
    if (fs.existsSync(userDir)) {
      fs.rmSync(userDir, { recursive: true, force: true });
    }

    return { deletedCount: Number(result.rowCount || 0) };
  }

  resolveUserFilePath(userId: string, filename: string): string {
    const safeFilename = path.basename(filename);
    const filePath = path.join(this.uploadsRoot, userId, safeFilename);
    if (!fs.existsSync(filePath)) {
      throw new NotFoundException('File not found');
    }
    return filePath;
  }

  private async readFileBuffer(filePath: string): Promise<Buffer | undefined> {
    if (!filePath) return undefined;
    if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
      try {
        const res = await fetch(filePath);
        if (!res.ok) return undefined;
        return Buffer.from(await res.arrayBuffer());
      } catch {
        return undefined;
      }
    }

    const parts = filePath.split('/').filter(Boolean);
    if (parts.length >= 4) {
      const userId = parts[parts.length - 2];
      const filename = path.basename(parts[parts.length - 1]);
      const diskPath = path.join(this.uploadsRoot, userId, filename);
      if (fs.existsSync(diskPath)) {
        return fs.readFileSync(diskPath);
      }
    }
    return undefined;
  }

  private async deleteStoredFile(
    filePath: string,
    resourceType: 'image' | 'raw',
  ) {
    if (!filePath) return;
    if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
      await this.cloudinary.deleteByUrl(filePath, resourceType);
      return;
    }

    const parts = filePath.split('/').filter(Boolean);
    if (parts.length >= 4) {
      const userId = parts[parts.length - 2];
      const filename = path.basename(parts[parts.length - 1]);
      const diskPath = path.join(this.uploadsRoot, userId, filename);
      if (fs.existsSync(diskPath)) {
        fs.unlinkSync(diskPath);
      }
    }
  }
}
