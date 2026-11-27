import { BadRequestException } from '@nestjs/common';
import { diskStorage } from 'multer';
import * as fs from 'fs';
import * as path from 'path';

export const MAX_UPLOAD_SIZE_KB = 500;
export const MAX_UPLOAD_SIZE_BYTES = MAX_UPLOAD_SIZE_KB * 1024;

const ALLOWED_MIME_EXTENSIONS: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/gif': ['.gif'],
  'application/pdf': ['.pdf'],
};

const ALLOWED_EXTENSIONS = new Set(
  Object.values(ALLOWED_MIME_EXTENSIONS).flat(),
);

export function getUploadsRoot(): string {
  return process.env.UPLOADS_DIR || path.join(process.cwd(), 'uploads');
}

function detectFileKindByMagicBytes(
  header: Buffer,
): 'jpeg' | 'png' | 'gif' | 'webp' | 'pdf' | null {
  if (header.length < 4) return null;

  // JPEG: FF D8 FF
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return 'jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    header.length >= 8 &&
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47 &&
    header[4] === 0x0d &&
    header[5] === 0x0a &&
    header[6] === 0x1a &&
    header[7] === 0x0a
  ) {
    return 'png';
  }

  // GIF: GIF87a / GIF89a
  if (
    header[0] === 0x47 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x38
  ) {
    return 'gif';
  }

  // WEBP: RIFF....WEBP
  if (
    header.length >= 12 &&
    header[0] === 0x52 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x46 &&
    header[8] === 0x57 &&
    header[9] === 0x45 &&
    header[10] === 0x42 &&
    header[11] === 0x50
  ) {
    return 'webp';
  }

  // PDF: %PDF-
  if (
    header.length >= 5 &&
    header[0] === 0x25 &&
    header[1] === 0x50 &&
    header[2] === 0x44 &&
    header[3] === 0x46 &&
    header[4] === 0x2d
  ) {
    return 'pdf';
  }

  return null;
}

const MIME_TO_KIND: Record<string, 'jpeg' | 'png' | 'gif' | 'webp' | 'pdf'> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

/**
 * Valida a assinatura binária (magic bytes) e o tamanho real do arquivo gravado.
 * Em caso de arquivo forjado/inválido, remove o arquivo do disco imediatamente.
 */
export function validateUploadedFileSignature(file?: Express.Multer.File) {
  if (!file) return;

  const removeInvalidFile = () => {
    if (file.path && fs.existsSync(file.path)) {
      try {
        fs.unlinkSync(file.path);
      } catch {
        // ignore cleanup error
      }
    }
  };

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    removeInvalidFile();
    throw new BadRequestException(
      `Arquivo excede o limite máximo permitido de ${MAX_UPLOAD_SIZE_KB} KB.`,
    );
  }

  let header = Buffer.alloc(12);
  let bytesRead = 0;
  try {
    const fd = fs.openSync(file.path, 'r');
    try {
      bytesRead = fs.readSync(fd, header, 0, 12, 0);
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    removeInvalidFile();
    throw new BadRequestException('Não foi possível validar o arquivo enviado.');
  }

  const detectedKind = detectFileKindByMagicBytes(header.subarray(0, bytesRead));
  const expectedKind = MIME_TO_KIND[file.mimetype];

  if (!detectedKind || !expectedKind || detectedKind !== expectedKind) {
    removeInvalidFile();
    throw new BadRequestException(
      'O conteúdo do arquivo não corresponde a uma imagem válida (JPG, PNG, WEBP, GIF) ou PDF.',
    );
  }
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
        const ext = path.extname(file.originalname).toLowerCase();
        const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.bin';
        const safeBase = path
          .basename(file.originalname, ext)
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 40);
        const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
        cb(null, `${safeBase || 'arquivo'}-${unique}${safeExt}`);
      },
    }),
    limits: {
      fileSize: MAX_UPLOAD_SIZE_BYTES,
      files: 1,
    },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const allowedExtsForMime = ALLOWED_MIME_EXTENSIONS[file.mimetype];

      if (
        !allowedExtsForMime ||
        !ALLOWED_EXTENSIONS.has(ext) ||
        !allowedExtsForMime.includes(ext)
      ) {
        return cb(
          new BadRequestException(
            `Formato não suportado. Envie apenas JPG, JPEG, PNG, WEBP, GIF ou PDF (máx. ${MAX_UPLOAD_SIZE_KB} KB).`,
          ),
          false,
        );
      }
      cb(null, true);
    },
  };
}
