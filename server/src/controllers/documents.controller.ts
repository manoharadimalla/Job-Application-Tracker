import fs from 'fs';
import path from 'path';
import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { verifyUploadedDocument } from '../utils/fileValidation';

export const createDocumentBodySchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  type: z.enum(['resume', 'cover_letter']).default('resume'),
  versionLabel: z.string().trim().max(60).optional(),
  fileUrl: z.string().trim().url().optional(),
});

export async function listDocuments(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const documents = await prisma.document.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { resumeApplications: true, attachments: true },
        },
      },
    });
    res.json({ documents });
  } catch (err) {
    next(err);
  }
}

export async function uploadDocument(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const file = req.file;
  const cleanupFile = () => {
    if (file?.path) {
      return fs.promises.unlink(file.path).catch(() => {});
    }
    return Promise.resolve();
  };

  try {
    const userId = req.user!.userId;
    const parsed = createDocumentBodySchema.safeParse(req.body);
    if (!parsed.success) {
      await cleanupFile();
      return next(parsed.error);
    }

    if (!file && !parsed.data.fileUrl) {
      return next(new AppError(400, 'Please upload a PDF/DOCX file or provide a file URL'));
    }

    if (file) {
      const ext = path.extname(file.filename).toLowerCase();
      const validContent = await verifyUploadedDocument(file.path, ext);
      if (!validContent) {
        await cleanupFile();
        return next(new AppError(400, 'File content does not match an allowed document format'));
      }
    }

    const fileUrl = file ? `/uploads/${file.filename}` : parsed.data.fileUrl!;
    const name = parsed.data.name || file?.originalname || 'Untitled Document';

    const document = await prisma.document.create({
      data: {
        userId,
        name,
        type: parsed.data.type,
        fileUrl,
        versionLabel: parsed.data.versionLabel || null,
      },
    });

    res.status(201).json({ document });
  } catch (err) {
    await cleanupFile();
    next(err);
  }
}

export async function downloadDocument(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const doc = await prisma.document.findFirst({
      where: { id: String(req.params.id), userId: req.user!.userId },
    });
    if (!doc || !doc.fileUrl.startsWith('/uploads/')) {
      return next(new AppError(404, 'Not found'));
    }

    const uploadsRoot = path.resolve(process.cwd(), 'uploads');
    const filePath = path.resolve(process.cwd(), doc.fileUrl.replace(/^\/+/, ''));
    if (!filePath.startsWith(uploadsRoot + path.sep)) {
      return next(new AppError(400, 'Invalid path'));
    }

    if (!fs.existsSync(filePath)) {
      return next(new AppError(404, 'File not found'));
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.download(filePath, doc.name);
  } catch (err) {
    next(err);
  }
}

export async function deleteDocument(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const doc = await prisma.document.findFirst({ where: { id, userId } });
    if (!doc) {
      return next(new AppError(404, 'Document not found'));
    }

    await prisma.document.delete({ where: { id } });

    if (doc.fileUrl.startsWith('/uploads/')) {
      const localPath = path.resolve(process.cwd(), doc.fileUrl.replace(/^\/+/, ''));
      fs.promises.unlink(localPath).catch(() => {});
    }

    res.json({ message: 'Document deleted' });
  } catch (err) {
    next(err);
  }
}
