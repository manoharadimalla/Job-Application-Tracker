import axios from 'axios';
import type {
  ActivityFeedItem,
  AnalyticsSummary,
  Application,
  ApplicationStatus,
  DocumentItem,
  EmailClassification,
  EmailEvent,
  FunnelStage,
  NotificationItem,
  Reminder,
  ReminderType,
  ResumePerformancePoint,
  User,
  WeeklyActivityPoint,
} from '../types';

export const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

let csrfTokenMemory: string | null = null;

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : null;
}

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toLowerCase();
  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    const token = readCookie('csrf_token') || csrfTokenMemory;
    if (token) {
      config.headers = config.headers || {};
      config.headers['X-CSRF-Token'] = token;
    }
  }
  return config;
});

let isRefreshing = false;
let pendingQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

function processQueue(error: unknown) {
  pendingQueue.forEach((p) => {
    if (error) p.reject(error);
    else p.resolve();
  });
  pendingQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original?._retry &&
      !original?.url?.includes('/auth/login') &&
      !original?.url?.includes('/auth/register') &&
      !original?.url?.includes('/auth/refresh')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then(() => api(original));
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const refreshRes = await api.post<{ csrfToken?: string }>('/auth/refresh');
        if (refreshRes.data?.csrfToken) {
          csrfTokenMemory = refreshRes.data.csrfToken;
        }
        processQueue(null);
        return api(original);
      } catch (refreshErr) {
        processQueue(refreshErr);
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  register: async (data: { name: string; email: string; password: string }) => {
    const res = await api.post<{ user: User; csrfToken?: string }>('/auth/register', data);
    if (res.data.csrfToken) csrfTokenMemory = res.data.csrfToken;
    return res.data.user;
  },
  login: async (data: { email: string; password: string }) => {
    const res = await api.post<{ user: User; csrfToken?: string }>('/auth/login', data);
    if (res.data.csrfToken) csrfTokenMemory = res.data.csrfToken;
    return res.data.user;
  },
  logout: async () => {
    await api.post('/auth/logout');
    csrfTokenMemory = null;
  },
  me: async () => {
    const res = await api.get<{ user: User; csrfToken?: string }>('/me');
    if (res.data.csrfToken) csrfTokenMemory = res.data.csrfToken;
    return res.data.user;
  },
  updateMe: async (data: {
    name?: string;
    emailNotifications?: boolean;
    weeklySummary?: boolean;
  }) => {
    const res = await api.patch<{ user: User }>('/me', data);
    return res.data.user;
  },
};

export const applicationsApi = {
  list: async (params?: {
    status?: ApplicationStatus | '';
    search?: string;
    tag?: string;
    sort?: string;
  }) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined)
    );
    const res = await api.get<{ applications: Application[] }>('/applications', {
      params: cleanParams,
    });
    return res.data.applications;
  },
  get: async (id: string) => {
    const res = await api.get<{ application: Application }>(`/applications/${id}`);
    return res.data.application;
  },
  create: async (data: Partial<Application>) => {
    const res = await api.post<{ application: Application }>('/applications', data);
    return res.data.application;
  },
  update: async (id: string, data: Partial<Application>) => {
    const res = await api.patch<{ application: Application }>(`/applications/${id}`, data);
    return res.data.application;
  },
  updateStatus: async (id: string, status: ApplicationStatus) => {
    const res = await api.patch<{ application: Application }>(
      `/applications/${id}/status`,
      { status }
    );
    return res.data.application;
  },
  remove: async (id: string) => {
    await api.delete(`/applications/${id}`);
  },
  autofill: async (jobUrl: string) => {
    const res = await api.post<{
      company: string;
      roleTitle: string;
      location: string;
      source: string;
    }>('/applications/autofill', { jobUrl });
    return res.data;
  },
  attachDocument: async (applicationId: string, documentId: string) => {
    const res = await api.post<{ document: DocumentItem }>(
      `/applications/${applicationId}/documents`,
      { documentId }
    );
    return res.data.document;
  },
  detachDocument: async (applicationId: string, documentId: string) => {
    await api.delete(`/applications/${applicationId}/documents/${documentId}`);
  },
};

export const remindersApi = {
  list: async () => {
    const res = await api.get<{ reminders: Reminder[] }>('/reminders');
    return res.data.reminders;
  },
  create: async (
    applicationId: string,
    data: { type: ReminderType; remindAt: string; message: string }
  ) => {
    const res = await api.post<{ reminder: Reminder }>(
      `/applications/${applicationId}/reminders`,
      data
    );
    return res.data.reminder;
  },
  update: async (id: string, data: Partial<Reminder>) => {
    const res = await api.patch<{ reminder: Reminder }>(`/reminders/${id}`, data);
    return res.data.reminder;
  },
  remove: async (id: string) => {
    await api.delete(`/reminders/${id}`);
  },
};

export const documentsApi = {
  list: async () => {
    const res = await api.get<{ documents: DocumentItem[] }>('/documents');
    return res.data.documents;
  },
  upload: async (formData: FormData) => {
    const res = await api.post<{ document: DocumentItem }>('/documents', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.document;
  },
  remove: async (id: string) => {
    await api.delete(`/documents/${id}`);
  },
  fileUrl: (doc: Pick<DocumentItem, 'id' | 'fileUrl'>) =>
    doc.fileUrl.startsWith('/uploads/') ? `${API_BASE}/documents/${doc.id}/file` : doc.fileUrl,
};

export const gmailApi = {
  getConnectUrl: async () => {
    const res = await api.get<{ url: string }>('/gmail/connect');
    return res.data.url;
  },
  status: async () => {
    const res = await api.get<{
      connected: boolean;
      status: string;
      lastSyncedAt: string | null;
    }>('/gmail/status');
    return res.data;
  },
  sync: async () => {
    const res = await api.post<{
      result: { scanned: number; matched: number; updated: number; pendingReview: number };
    }>('/gmail/sync');
    return res.data.result;
  },
  disconnect: async () => {
    await api.delete('/gmail/disconnect');
  },
  events: async () => {
    const res = await api.get<{ events: EmailEvent[] }>('/gmail/events');
    return res.data.events;
  },
  reviewEvent: async (
    id: string,
    data: { classification: EmailClassification; applyStatusUpdate: boolean }
  ) => {
    const res = await api.patch<{ event: EmailEvent }>(`/gmail/events/${id}/review`, data);
    return res.data.event;
  },
};

export const analyticsApi = {
  summary: async () => {
    const res = await api.get<{ summary: AnalyticsSummary }>('/analytics/summary');
    return res.data.summary;
  },
  funnel: async () => {
    const res = await api.get<{ funnel: FunnelStage[] }>('/analytics/funnel');
    return res.data.funnel;
  },
  weekly: async () => {
    const res = await api.get<{ weekly: WeeklyActivityPoint[] }>('/analytics/weekly');
    return res.data.weekly;
  },
  resumePerformance: async () => {
    const res = await api.get<{ resumePerformance: ResumePerformancePoint[] }>(
      '/analytics/resume-performance'
    );
    return res.data.resumePerformance;
  },
};

export const notificationsApi = {
  list: async () => {
    const res = await api.get<{ notifications: NotificationItem[]; unreadCount: number }>(
      '/notifications'
    );
    return res.data;
  },
  markRead: async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
  },
  markAllRead: async () => {
    await api.patch('/notifications/read-all');
  },
  activityFeed: async () => {
    const res = await api.get<{ feed: ActivityFeedItem[] }>('/activity');
    return res.data.feed;
  },
};
