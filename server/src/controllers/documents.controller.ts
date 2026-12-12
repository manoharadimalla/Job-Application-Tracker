import fs from 'fs';
import path from 'path';
import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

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
  try {
    const userId = req.user!.userId;
    const parsed = createDocumentBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return next(parsed.error);
    }

    const file = req.file;
    if (!file && !parsed.data.fileUrl) {
      return next(new AppError(400, 'Please upload a PDF/DOCX file or provide a file URL'));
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
