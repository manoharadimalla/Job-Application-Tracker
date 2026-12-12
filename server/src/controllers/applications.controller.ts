import { Response, NextFunction } from 'express';
import { ApplicationStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { autofillFromJobUrl } from '../services/autofill.service';

const statusEnum = z.enum([
  'WISHLIST',
  'APPLIED',
  'ONLINE_ASSESSMENT',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
]);

export const createApplicationSchema = z.object({
  company: z.string().trim().min(1, 'Company is required').max(120),
  roleTitle: z.string().trim().min(1, 'Role title is required').max(160),
  jobUrl: z.string().trim().url('Invalid URL').optional().or(z.literal('')),
  location: z.string().trim().max(120).optional().or(z.literal('')),
  salaryRange: z.string().trim().max(80).optional().or(z.literal('')),
  source: z.string().trim().max(80).optional().or(z.literal('')),
  status: statusEnum.default('WISHLIST'),
  dateApplied: z.string().datetime().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional().nullable(),
  notes: z.string().max(5000).optional().or(z.literal('')),
  tags: z.array(z.string().trim().max(40)).max(15).optional(),
  resumeVersionId: z.string().optional().nullable(),
});

export const updateApplicationSchema = createApplicationSchema.partial();

export const updateStatusSchema = z.object({
  status: statusEnum,
});

export const autofillSchema = z.object({
  jobUrl: z.string().trim().url('Please enter a valid job posting URL'),
});

export const attachDocumentSchema = z.object({
  documentId: z.string().min(1),
});

export const listApplicationsQuerySchema = z.object({
  status: statusEnum.optional(),
  search: z.string().trim().optional(),
  tag: z.string().trim().optional(),
  sort: z.enum(['newest', 'oldest', 'company', 'updated']).default('updated'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

function parseDateApplied(raw?: string | null): Date | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '') return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function listApplications(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as z.infer<typeof listApplicationsQuerySchema>;
    const userId = req.user!.userId;

    const where: Prisma.ApplicationWhereInput = { userId };

    if (query.status) {
      where.status = query.status as ApplicationStatus;
    }

    if (query.tag) {
      where.tags = { has: query.tag };
    }

    if (query.search) {
      where.OR = [
        { company: { contains: query.search, mode: 'insensitive' } },
        { roleTitle: { contains: query.search, mode: 'insensitive' } },
        { location: { contains: query.search, mode: 'insensitive' } },
        { notes: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    let orderBy: Prisma.ApplicationOrderByWithRelationInput = { updatedAt: 'desc' };
    if (query.sort === 'newest') orderBy = { createdAt: 'desc' };
    if (query.sort === 'oldest') orderBy = { createdAt: 'asc' };
    if (query.sort === 'company') orderBy = { company: 'asc' };

    const skip = (query.page - 1) * query.limit;

    const [applications, total] = await Promise.all([
      prisma.application.findMany({
        where,
        orderBy,
        skip,
        take: query.limit,
        include: {
          resumeVersion: {
            select: { id: true, name: true, versionLabel: true },
          },
          _count: {
            select: { reminders: true, emailEvents: true },
          },
        },
      }),
      prisma.application.count({ where }),
    ]);

    res.json({
      applications,
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createApplication(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const data = req.body as z.infer<typeof createApplicationSchema>;

    if (data.resumeVersionId) {
      const doc = await prisma.document.findFirst({
        where: { id: data.resumeVersionId, userId },
      });
      if (!doc) {
        return next(new AppError(404, 'Selected resume version not found'));
      }
    }

    const parsedDate = parseDateApplied(data.dateApplied);
    const effectiveDateApplied =
      parsedDate !== undefined
        ? parsedDate
        : data.status !== 'WISHLIST'
          ? new Date()
          : null;

    const application = await prisma.application.create({
      data: {
        userId,
        company: data.company,
        roleTitle: data.roleTitle,
        jobUrl: data.jobUrl || null,
        location: data.location || null,
        salaryRange: data.salaryRange || null,
        source: data.source || null,
        status: data.status,
        dateApplied: effectiveDateApplied,
        notes: data.notes || null,
        tags: data.tags || [],
        resumeVersionId: data.resumeVersionId || null,
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: data.status,
            source: 'manual',
          },
        },
      },
      include: {
        resumeVersion: { select: { id: true, name: true, versionLabel: true } },
        statusHistory: { orderBy: { changedAt: 'desc' } },
      },
    });

    res.status(201).json({ application });
  } catch (err) {
    next(err);
  }
}

export async function getApplication(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const application = await prisma.application.findFirst({
      where: { id, userId },
      include: {
        resumeVersion: true,
        attachments: {
          include: { document: true },
        },
        statusHistory: {
          orderBy: { changedAt: 'desc' },
          include: {
            emailEvent: {
              select: { id: true, subject: true, sender: true, classification: true },
            },
          },
        },
        reminders: {
          orderBy: { remindAt: 'asc' },
        },
        emailEvents: {
          orderBy: { receivedAt: 'desc' },
        },
      },
    });

    if (!application) {
      return next(new AppError(404, 'Application not found'));
    }

    res.json({ application });
  } catch (err) {
    next(err);
  }
}

export async function updateApplication(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);
    const data = req.body as z.infer<typeof updateApplicationSchema>;

    const existing = await prisma.application.findFirst({ where: { id, userId } });
    if (!existing) {
      return next(new AppError(404, 'Application not found'));
    }

    if (data.resumeVersionId) {
      const doc = await prisma.document.findFirst({
        where: { id: data.resumeVersionId, userId },
      });
      if (!doc) {
        return next(new AppError(404, 'Selected resume version not found'));
      }
    }

    const parsedDate = parseDateApplied(data.dateApplied);
    const statusChanged = data.status && data.status !== existing.status;

    const application = await prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id },
        data: {
          ...(data.company !== undefined ? { company: data.company } : {}),
          ...(data.roleTitle !== undefined ? { roleTitle: data.roleTitle } : {}),
          ...(data.jobUrl !== undefined ? { jobUrl: data.jobUrl || null } : {}),
          ...(data.location !== undefined ? { location: data.location || null } : {}),
          ...(data.salaryRange !== undefined ? { salaryRange: data.salaryRange || null } : {}),
          ...(data.source !== undefined ? { source: data.source || null } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(parsedDate !== undefined ? { dateApplied: parsedDate } : {}),
          ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
          ...(data.tags !== undefined ? { tags: data.tags } : {}),
          ...(data.resumeVersionId !== undefined
            ? { resumeVersionId: data.resumeVersionId || null }
            : {}),
        },
        include: {
          resumeVersion: { select: { id: true, name: true, versionLabel: true } },
        },
      });

      if (statusChanged && data.status) {
        await tx.statusHistory.create({
          data: {
            applicationId: id,
            fromStatus: existing.status,
            toStatus: data.status,
            source: 'manual',
          },
        });
      }

      return updated;
    });

    res.json({ application });
  } catch (err) {
    next(err);
  }
}

export async function updateApplicationStatus(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);
    const { status } = req.body as z.infer<typeof updateStatusSchema>;

    const existing = await prisma.application.findFirst({ where: { id, userId } });
    if (!existing) {
      return next(new AppError(404, 'Application not found'));
    }

    if (existing.status === status) {
      res.json({ application: existing });
      return;
    }

    const shouldSetAppliedDate =
      status === 'APPLIED' && !existing.dateApplied ? new Date() : existing.dateApplied;

    const [application] = await prisma.$transaction([
      prisma.application.update({
        where: { id },
        data: {
          status,
          dateApplied: shouldSetAppliedDate,
        },
        include: {
          resumeVersion: { select: { id: true, name: true, versionLabel: true } },
        },
      }),
      prisma.statusHistory.create({
        data: {
          applicationId: id,
          fromStatus: existing.status,
          toStatus: status,
          source: 'manual',
        },
      }),
    ]);

    res.json({ application });
  } catch (err) {
    next(err);
  }
}

export async function deleteApplication(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const existing = await prisma.application.findFirst({ where: { id, userId } });
    if (!existing) {
      return next(new AppError(404, 'Application not found'));
    }

    await prisma.application.delete({ where: { id } });
    res.json({ message: 'Application deleted' });
  } catch (err) {
    next(err);
  }
}

export async function autofillApplication(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { jobUrl } = req.body as z.infer<typeof autofillSchema>;
    const result = await autofillFromJobUrl(jobUrl);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function attachDocumentToApplication(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);
    const { documentId } = req.body as z.infer<typeof attachDocumentSchema>;

    const [app, doc] = await Promise.all([
      prisma.application.findFirst({ where: { id, userId } }),
      prisma.document.findFirst({ where: { id: documentId, userId } }),
    ]);

    if (!app) return next(new AppError(404, 'Application not found'));
    if (!doc) return next(new AppError(404, 'Document not found'));

    await prisma.applicationDocument.upsert({
      where: { applicationId_documentId: { applicationId: id, documentId } },
      create: { applicationId: id, documentId },
      update: {},
    });

    res.status(201).json({ message: 'Document attached', document: doc });
  } catch (err) {
    next(err);
  }
}

export async function detachDocumentFromApplication(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);
    const documentId = String(req.params.documentId);

    const app = await prisma.application.findFirst({ where: { id, userId } });
    if (!app) return next(new AppError(404, 'Application not found'));

    await prisma.applicationDocument.deleteMany({
      where: { applicationId: id, documentId },
    });

    res.json({ message: 'Document detached' });
  } catch (err) {
    next(err);
  }
}
