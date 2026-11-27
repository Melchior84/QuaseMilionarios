import { BadRequestException } from '@nestjs/common';
import { diskStorage } from 'multer';
import * as fs from 'fs';
import * as path from 'path';

export function getUploadsRoot(): string {
  return process.env.UPLOADS_DIR || path.join(process.cwd(), 'uploads');
}

export function createMulterOptions(subfolder: 'receipts' | 'tickets') {
  const destinationDir = path.join(getUploadsRoot(), subfolder);
  fs.mkdirSync(destinationDir, { recursive: true });

  return {
    storage: diskStorage({
      destination: (_req, _file, cb) => {
        fs.mkdirSync(destinationDir, { recursive: true });
        cb(null, destinationDir);
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase() || '.bin';
        const safeBase = path
          .basename(file.originalname, ext)
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 40);
        const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
        cb(null, `${safeBase}-${unique}${ext}`);
      },
    }),
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB
    },
    fileFilter: (_req, file, cb) => {
      const allowed = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'application/pdf',
      ];
      if (!allowed.includes(file.mimetype)) {
        return cb(
          new BadRequestException(
            'Formato não suportado. Envie uma imagem (JPG, PNG, WEBP) ou PDF.',
          ),
          false,
        );
      }
      cb(null, true);
    },
  };
}
