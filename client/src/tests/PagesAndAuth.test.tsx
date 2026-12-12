import '@testing-library/jest-dom';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { DashboardPage } from '../pages/DashboardPage';
import { AnalyticsPage } from '../pages/AnalyticsPage';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { analyticsApi, applicationsApi, authApi } from '../services/api';

let latestOnDragEnd: ((event: any) => void) | undefined;

jest.mock('@dnd-kit/core', () => {
  const actual = jest.requireActual('@dnd-kit/core');
  return {
    ...actual,
    DndContext: ({ children, onDragEnd }: any) => {
      latestOnDragEnd = onDragEnd;
      return <div data-testid="mock-dnd-context">{children}</div>;
    },
    DragOverlay: ({ children }: any) => <div>{children}</div>,
  };
});

jest.mock('../services/api', () => ({
  API_BASE: '/api',
  authApi: {
    me: jest.fn(async () => ({
      id: 'user-1',
      name: 'Alex Rivera',
      email: 'alex@example.com',
      avatarUrl: null,
      emailNotifications: true,
      weeklySummary: true,
      createdAt: '2026-11-01T00:00:00.000Z',
    })),
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
  },
  applicationsApi: {
    list: jest.fn(async () => [
      {
        id: 'app-1',
        company: 'Stripe',
        roleTitle: 'Backend Intern',
        jobUrl: null,
        location: 'Remote',
        salaryRange: null,
        source: 'Careers Page',
        status: 'APPLIED',
        dateApplied: '2026-11-01T00:00:00.000Z',
        notes: null,
        tags: ['fintech'],
        resumeVersionId: null,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
    ]),
    updateStatus: jest.fn(async (id: string, status: string) => ({
      id,
      company: 'Stripe',
      roleTitle: 'Backend Intern',
      jobUrl: null,
      location: 'Remote',
      salaryRange: null,
      source: 'Careers Page',
      status,
      dateApplied: '2026-11-01T00:00:00.000Z',
      notes: null,
      tags: ['fintech'],
      resumeVersionId: null,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-02T00:00:00.000Z',
    })),
  },
  analyticsApi: {
    summary: jest.fn(async () => ({
      totalApplications: 6,
      appliedCount: 5,
      interviewCount: 2,
      offerCount: 1,
      rejectedCount: 1,
      responseRate: 60,
      offerRate: 20,
      avgDaysToFirstReply: 4.5,
    })),
    funnel: jest.fn(async () => [
      { status: 'APPLIED', label: 'Applied', reachedCount: 5, conversionFromApplied: 100 },
      { status: 'INTERVIEW', label: 'Interview', reachedCount: 2, conversionFromApplied: 40 },
    ]),
    weekly: jest.fn(async () => [{ weekStart: '2026-11-02', applications: 3 }]),
    resumePerformance: jest.fn(async () => [
      {
        documentId: 'doc-1',
        name: 'SWE_v1.pdf',
        versionLabel: 'SWE v1',
        totalApplications: 5,
        callbacks: 3,
        callbackRate: 60,
      },
    ]),
  },
  notificationsApi: {
    list: jest.fn(async () => ({ notifications: [], unreadCount: 0 })),
    activityFeed: jest.fn(async () => []),
  },
  documentsApi: {
    list: jest.fn(async () => []),
  },
}));

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('Auth Forms, Drag-and-Drop Status Move & Analytics Page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    latestOnDragEnd = undefined;
  });

  it('submits LoginPage form and handles API error feedback', async () => {
    (authApi.login as jest.Mock).mockRejectedValueOnce({
      response: { data: { error: 'Invalid email or password' } },
    });

    renderWithProviders(<LoginPage />);

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'alex@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'wrongpass' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(authApi.login).toHaveBeenCalledWith({
        email: 'alex@example.com',
        password: 'wrongpass',
      });
      expect(screen.getByText('Invalid email or password')).toBeInTheDocument();
    });
  });

  it('validates password length and submits RegisterPage form', async () => {
    (authApi.register as jest.Mock).mockResolvedValueOnce({
      id: 'user-2',
      name: 'Sam',
      email: 'sam@example.com',
    });

    renderWithProviders(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'Sam' },
    });
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'sam@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'short' },
    });
    fireEvent.submit(screen.getByRole('button', { name: /create account/i }).closest('form')!);

    expect(
      await screen.findByText('Password must be at least 8 characters')
    ).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'StrongPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(authApi.register).toHaveBeenCalledWith({
        name: 'Sam',
        email: 'sam@example.com',
        password: 'StrongPass123!',
      });
    });
  });

  it('updates application status via mocked API on Kanban drag-and-drop', async () => {
    renderWithProviders(<DashboardPage />);

    const appliedCol = await screen.findByTestId('kanban-column-APPLIED');
    expect(appliedCol).toHaveTextContent('Stripe');

    expect(latestOnDragEnd).toBeDefined();
    await act(async () => {
      latestOnDragEnd!({
        active: { id: 'app-1' },
        over: { id: 'INTERVIEW' },
      });
    });

    await waitFor(() => {
      expect(applicationsApi.updateStatus).toHaveBeenCalledWith('app-1', 'INTERVIEW');
      expect(screen.getByTestId('kanban-column-INTERVIEW')).toHaveTextContent('Stripe');
    });
  });

  it('renders AnalyticsPage KPIs and charts with sample data', async () => {
    renderWithProviders(<AnalyticsPage />);

    expect(await screen.findByText('60%')).toBeInTheDocument();
    expect(screen.getByText('4.5d')).toBeInTheDocument();
    expect(screen.getByText('20%')).toBeInTheDocument();
    expect(screen.getByText('Application Funnel (Stages Reached)')).toBeInTheDocument();
    expect(analyticsApi.summary).toHaveBeenCalled();
    expect(analyticsApi.funnel).toHaveBeenCalled();
    expect(analyticsApi.weekly).toHaveBeenCalled();
    expect(analyticsApi.resumePerformance).toHaveBeenCalled();
  });
});
