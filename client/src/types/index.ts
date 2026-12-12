export type ApplicationStatus =
  | 'WISHLIST'
  | 'APPLIED'
  | 'ONLINE_ASSESSMENT'
  | 'INTERVIEW'
  | 'OFFER'
  | 'REJECTED';

export type ReminderType = 'follow_up' | 'interview' | 'deadline';
export type ReminderStatus = 'pending' | 'sent' | 'failed';
export type DocumentType = 'resume' | 'cover_letter';
export type EmailClassification =
  | 'interview'
  | 'rejection'
  | 'assessment'
  | 'offer'
  | 'application_received'
  | 'other';

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  emailNotifications: boolean;
  weeklySummary: boolean;
  gmailConnected?: boolean;
  gmailLastSyncedAt?: string | null;
  createdAt: string;
}

export interface DocumentItem {
  id: string;
  name: string;
  type: DocumentType;
  fileUrl: string;
  versionLabel: string | null;
  createdAt: string;
  _count?: {
    resumeApplications: number;
    attachments: number;
  };
}

export interface StatusHistoryItem {
  id: string;
  applicationId: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  changedAt: string;
  source: 'manual' | 'email';
  emailEvent?: {
    id: string;
    subject: string;
    sender: string;
    classification: EmailClassification;
  } | null;
}

export interface Reminder {
  id: string;
  applicationId: string;
  type: ReminderType;
  remindAt: string;
  message: string;
  status: ReminderStatus;
  createdAt: string;
  application?: {
    id: string;
    company: string;
    roleTitle: string;
    status: ApplicationStatus;
  };
}

export interface EmailEvent {
  id: string;
  applicationId: string;
  gmailMessageId: string;
  sender: string;
  subject: string;
  snippet: string;
  classification: EmailClassification;
  confidence: number;
  suggestedStatus: ApplicationStatus | null;
  isReviewed: boolean;
  receivedAt: string;
  application?: {
    id: string;
    company: string;
    roleTitle: string;
    status: ApplicationStatus;
  };
}

export interface Application {
  id: string;
  company: string;
  roleTitle: string;
  jobUrl: string | null;
  location: string | null;
  salaryRange: string | null;
  source: string | null;
  status: ApplicationStatus;
  dateApplied: string | null;
  notes: string | null;
  tags: string[];
  resumeVersionId: string | null;
  resumeVersion?: {
    id: string;
    name: string;
    versionLabel: string | null;
  } | null;
  attachments?: Array<{
    documentId: string;
    document: DocumentItem;
  }>;
  statusHistory?: StatusHistoryItem[];
  reminders?: Reminder[];
  emailEvents?: EmailEvent[];
  _count?: {
    reminders: number;
    emailEvents: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  applicationId: string | null;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface ActivityFeedItem {
  id: string;
  kind: 'status_change' | 'email_event' | 'reminder';
  timestamp: string;
  applicationId: string;
  company: string;
  roleTitle: string;
  title: string;
  meta: string;
}

export interface AnalyticsSummary {
  totalApplications: number;
  appliedCount: number;
  activeCount: number;
  interviewCount: number;
  offerCount: number;
  rejectedCount: number;
  responseRate: number;
  offerRate: number;
  avgDaysToFirstReply: number | null;
}

export interface FunnelStage {
  status: ApplicationStatus;
  label: string;
  count: number;
  reachedCount: number;
  conversionFromApplied: number;
}

export interface WeeklyActivityPoint {
  week: string;
  applications: number;
}

export interface ResumePerformancePoint {
  documentId: string;
  name: string;
  versionLabel: string;
  totalApplications: number;
  callbacks: number;
  offers: number;
  callbackRate: number;
}
