import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { env } from './env';
import { AppError } from '../middlewares/error.middleware';

export const UPLOAD_ROOT = path.resolve(process.cwd(), env.UPLOAD_DIR);
export const PRODUCTS_UPLOAD_DIR = path.join(UPLOAD_ROOT, 'products');
export const RECEIPTS_UPLOAD_DIR = path.join(UPLOAD_ROOT, 'receipts');

// Garantiza que las carpetas de subida existan al iniciar
fs.mkdirSync(PRODUCTS_UPLOAD_DIR, { recursive: true });
fs.mkdirSync(RECEIPTS_UPLOAD_DIR, { recursive: true });

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const RECEIPT_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

function buildSafeFilename(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase() || '.bin';
  const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  return `${unique}${ext}`;
}

export const uploadProductImage = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PRODUCTS_UPLOAD_DIR),
    filename: (_req, file, cb) => cb(null, buildSafeFilename(file.originalname)),
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIMES.has(file.mimetype)) {
      return cb(new AppError('Solo se permiten imágenes JPG, PNG o WEBP para productos.', 400));
    }
    cb(null, true);
  },
});

export const uploadReceiptFile = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, RECEIPTS_UPLOAD_DIR),
    filename: (_req, file, cb) => cb(null, buildSafeFilename(file.originalname)),
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (_req, file, cb) => {
    if (!RECEIPT_MIMES.has(file.mimetype)) {
      return cb(
        new AppError(
          'Formato de comprobante no permitido. Sube una imagen (JPG, PNG, WEBP) o un archivo PDF.',
          400
        )
      );
    }
    cb(null, true);
  },
});

export function removeFileIfExists(filePath: string | undefined): void {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Limpieza best-effort
  }
}
