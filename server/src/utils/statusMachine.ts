import { ApplicationStatus, EmailClassification } from '@prisma/client';

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  'WISHLIST',
  'APPLIED',
  'ONLINE_ASSESSMENT',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
];

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  WISHLIST: 'Wishlist',
  APPLIED: 'Applied',
  ONLINE_ASSESSMENT: 'Online Assessment',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  REJECTED: 'Rejected',
};

/**
 * Allowed transitions per blueprint Section 6.4 state machine.
 * Users on the Kanban board can also reorganize freely, while automated/strict checks
 * can validate forward or rejection transitions via isValidTransition.
 */
export const ALLOWED_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  WISHLIST: ['APPLIED', 'REJECTED'],
  APPLIED: ['ONLINE_ASSESSMENT', 'INTERVIEW', 'OFFER', 'REJECTED', 'WISHLIST'],
  ONLINE_ASSESSMENT: ['INTERVIEW', 'OFFER', 'REJECTED', 'APPLIED'],
  INTERVIEW: ['OFFER', 'REJECTED', 'ONLINE_ASSESSMENT'],
  OFFER: ['REJECTED', 'INTERVIEW'],
  REJECTED: ['APPLIED', 'INTERVIEW', 'WISHLIST'],
};

const STAGE_ORDER: Record<ApplicationStatus, number> = {
  WISHLIST: 0,
  APPLIED: 1,
  ONLINE_ASSESSMENT: 2,
  INTERVIEW: 3,
  OFFER: 4,
  REJECTED: 5,
};

export function isValidStatusTransition(
  from: ApplicationStatus,
  to: ApplicationStatus
): boolean {
  if (from === to) return false;
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Checks whether an email-driven transition should automatically advance the card.
 * Prevents moving a card backward (e.g. from Interview back to Online Assessment).
 */
export function shouldAutoAdvanceStatus(
  current: ApplicationStatus,
  next: ApplicationStatus
): boolean {
  if (current === next) return false;
  if (next === 'REJECTED') {
    return current !== 'OFFER';
  }
  if (current === 'REJECTED') return false;
  return STAGE_ORDER[next] > STAGE_ORDER[current];
}

export function classificationToStatus(
  classification: EmailClassification
): ApplicationStatus | null {
  switch (classification) {
    case 'assessment':
      return 'ONLINE_ASSESSMENT';
    case 'interview':
      return 'INTERVIEW';
    case 'offer':
      return 'OFFER';
    case 'rejection':
      return 'REJECTED';
    case 'application_received':
    case 'other':
    default:
      return null;
  }
}
