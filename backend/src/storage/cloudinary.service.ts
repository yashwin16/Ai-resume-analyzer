import { Injectable, Logger } from '@nestjs/common';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly configured: boolean;

  constructor() {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
    const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

    this.configured = Boolean(cloudName && apiKey && apiSecret);
    if (this.configured) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });
      this.logger.log('Cloudinary storage enabled');
    } else {
      this.logger.log(
        'Cloudinary env vars not set; using local disk uploads/ fallback',
      );
    }
  }

  isConfigured(): boolean {
    return this.configured;
  }

  async uploadBuffer(params: {
    buffer: Buffer;
    folder: string;
    publicId: string;
    resourceType: 'image' | 'raw';
    format?: string;
  }): Promise<string> {
    const { buffer, folder, publicId, resourceType, format } = params;

    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: publicId,
          resource_type: resourceType,
          ...(format ? { format } : {}),
          overwrite: true,
        },
        (error, res) => {
          if (error || !res) {
            return reject(error || new Error('Cloudinary upload failed'));
          }
          resolve(res);
        },
      );
      stream.end(buffer);
    });

    return result.secure_url;
  }

  async deleteByUrl(url: string, resourceType: 'image' | 'raw'): Promise<void> {
    if (!this.configured || !url || !url.includes('res.cloudinary.com')) {
      return;
    }

    try {
      const marker = '/upload/';
      const idx = url.indexOf(marker);
      if (idx === -1) return;

      let afterUpload = url.slice(idx + marker.length);
      // Strip optional version prefix like v1712345678/
      afterUpload = afterUpload.replace(/^v\d+\//, '');
      const publicId =
        resourceType === 'image'
          ? afterUpload.replace(/\.[^/.]+$/, '')
          : afterUpload;

      await cloudinary.uploader.destroy(publicId, {
        resource_type: resourceType,
      });
    } catch (error) {
      this.logger.warn(`Failed to delete Cloudinary asset: ${String(error)}`);
    }
  }
}
