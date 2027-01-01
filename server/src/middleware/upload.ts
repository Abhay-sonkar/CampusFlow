import crypto from 'crypto';
import fs from 'fs/promises';
import multer from 'multer';
import path from 'path';
import { ApiError } from '../utils/ApiError';

export type UploadKind = 'notices' | 'complaints';
export const uploadRoot = () => path.join(process.cwd(), 'uploads');

const MB = 1024 * 1024;

// The type is decided by the file's first bytes. The client's mimetype and file name are never trusted.
export function detectExtension(data: Buffer): '.pdf' | '.jpg' | '.png' | '.webp' | null {
  if (data.subarray(0, 5).toString('latin1') === '%PDF-') return '.pdf';
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return '.jpg';
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return '.webp';
  return null;
}

// Files stay in memory (5 MB each, 5 at most) until their content has been checked
const inMemory = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * MB, files: 5 } });
export const uploadPdf = inMemory.single('file');
export const uploadEvidence = inMemory.array('files', 5);

// Checks every file first, so one bad file means nothing is written
export async function saveFiles(kind: UploadKind, files: Express.Multer.File[], allowed: string[]) {
  const checked = files.map((file) => {
    const extension = detectExtension(file.buffer);
    if (!extension || !allowed.includes(extension)) {
      throw new ApiError(400, `"${file.originalname}" is not a valid ${allowed.join(', ')} file`);
    }
    return { file, filename: `${crypto.randomUUID()}${extension}` };
  });
  await fs.mkdir(path.join(uploadRoot(), kind), { recursive: true });
  return Promise.all(
    checked.map(async ({ file, filename }) => {
      await fs.writeFile(path.join(uploadRoot(), kind, filename), file.buffer);
      return { url: `/uploads/${kind}/${filename}`, name: file.originalname };
    }),
  );
}
