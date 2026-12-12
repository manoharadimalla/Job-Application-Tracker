import '@testing-library/jest-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { KanbanBoard } from '../components/KanbanBoard';
import { ApplicationForm } from '../components/ApplicationForm';
import type { Application } from '../types';

jest.mock('../services/api', () => ({
  documentsApi: {
    list: jest.fn(async () => []),
  },
  applicationsApi: {
    create: jest.fn(),
    update: jest.fn(),
    autofill: jest.fn(),
  },
}));

const sampleApps: Application[] = [
  {
    id: 'app-1',
    company: 'Stripe',
    roleTitle: 'SWE Intern',
    jobUrl: 'https://stripe.com/jobs',
    location: 'San Francisco',
    salaryRange: '$55/hr',
    source: 'Careers Page',
    status: 'INTERVIEW',
    dateApplied: '2026-11-01T00:00:00.000Z',
    notes: null,
    tags: ['fintech'],
    resumeVersionId: null,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-02T00:00:00.000Z',
  },
  {
    id: 'app-2',
    company: 'Vercel',
    roleTitle: 'Frontend Engineer',
    jobUrl: null,
    location: 'Remote',
    salaryRange: null,
    source: 'LinkedIn',
    status: 'OFFER',
    dateApplied: '2026-11-03T00:00:00.000Z',
    notes: null,
    tags: ['nextjs'],
    resumeVersionId: null,
    createdAt: '2026-11-03T00:00:00.000Z',
    updatedAt: '2026-11-04T00:00:00.000Z',
  },
];

describe('KanbanBoard and ApplicationForm', () => {
  it('renders all 6 Kanban columns and places cards in their matching columns', () => {
    render(
      <MemoryRouter>
        <KanbanBoard applications={sampleApps} onMoveStatus={jest.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByText('Wishlist')).toBeInTheDocument();
    expect(screen.getByText('Applied')).toBeInTheDocument();
    expect(screen.getByText('Online Assessment')).toBeInTheDocument();
    expect(screen.getByText('Interview')).toBeInTheDocument();
    expect(screen.getByText('Offer')).toBeInTheDocument();
    expect(screen.getByText('Rejected')).toBeInTheDocument();

    const interviewCol = screen.getByTestId('kanban-column-INTERVIEW');
    expect(interviewCol).toHaveTextContent('Stripe');
    expect(interviewCol).toHaveTextContent('SWE Intern');

    const offerCol = screen.getByTestId('kanban-column-OFFER');
    expect(offerCol).toHaveTextContent('Vercel');
  });

  it('validates required Company and Role Title fields in ApplicationForm', async () => {
    render(
      <ApplicationForm isOpen={true} onClose={jest.fn()} onSaved={jest.fn()} />
    );

    const submitButton = screen.getByRole('button', { name: /create application/i });
    const form = submitButton.closest('form')!;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(
        screen.getByText('Company and Role Title are required.')
      ).toBeInTheDocument();
    });
  });
});
