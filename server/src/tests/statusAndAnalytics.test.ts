import {
  classificationToStatus,
  isValidStatusTransition,
  shouldAutoAdvanceStatus,
} from '../utils/statusMachine';
import {
  AnalyticsApplicationInput,
  AnalyticsDocumentInput,
  computeAnalyticsSummary,
  computeFunnel,
  computeResumePerformance,
  computeWeeklyActivity,
} from '../services/analytics.service';
import { decryptToken, encryptToken } from '../utils/crypto';
import { matchEmailToApplication, matchEmailWithSignal } from '../services/emailMatch.service';
import { parseJobHtml } from '../services/autofill.service';

describe('Status Transition State Machine', () => {
  it('validates allowed forward and rejection transitions', () => {
    expect(isValidStatusTransition('WISHLIST', 'APPLIED')).toBe(true);
    expect(isValidStatusTransition('APPLIED', 'ONLINE_ASSESSMENT')).toBe(true);
    expect(isValidStatusTransition('ONLINE_ASSESSMENT', 'INTERVIEW')).toBe(true);
    expect(isValidStatusTransition('INTERVIEW', 'OFFER')).toBe(true);
    expect(isValidStatusTransition('APPLIED', 'REJECTED')).toBe(true);
    expect(isValidStatusTransition('APPLIED', 'APPLIED')).toBe(false);
  });

  it('prevents auto-advancing cards backward via email sync', () => {
    expect(shouldAutoAdvanceStatus('APPLIED', 'INTERVIEW')).toBe(true);
    expect(shouldAutoAdvanceStatus('INTERVIEW', 'ONLINE_ASSESSMENT')).toBe(false);
    expect(shouldAutoAdvanceStatus('OFFER', 'REJECTED')).toBe(false);
    expect(shouldAutoAdvanceStatus('REJECTED', 'INTERVIEW')).toBe(false);
  });

  it('maps email classifications to statuses accurately', () => {
    expect(classificationToStatus('assessment')).toBe('ONLINE_ASSESSMENT');
    expect(classificationToStatus('interview')).toBe('INTERVIEW');
    expect(classificationToStatus('offer')).toBe('OFFER');
    expect(classificationToStatus('rejection')).toBe('REJECTED');
    expect(classificationToStatus('application_received')).toBeNull();
    expect(classificationToStatus('other')).toBeNull();
  });
});

describe('Analytics Calculations', () => {
  const sampleApps: AnalyticsApplicationInput[] = [
    {
      id: '1',
      status: 'OFFER',
      dateApplied: new Date('2026-11-01T10:00:00Z'),
      createdAt: new Date('2026-11-01T10:00:00Z'),
      resumeVersionId: 'res-1',
      statusHistory: [
        { fromStatus: 'APPLIED', toStatus: 'INTERVIEW', changedAt: new Date('2026-11-05T10:00:00Z') },
        { fromStatus: 'INTERVIEW', toStatus: 'OFFER', changedAt: new Date('2026-11-12T10:00:00Z') },
      ],
      emailEvents: [],
    },
    {
      id: '2',
      status: 'REJECTED',
      dateApplied: new Date('2026-11-02T10:00:00Z'),
      createdAt: new Date('2026-11-02T10:00:00Z'),
      resumeVersionId: 'res-2',
      statusHistory: [
        { fromStatus: 'APPLIED', toStatus: 'REJECTED', changedAt: new Date('2026-11-08T10:00:00Z') },
      ],
      emailEvents: [],
    },
    {
      id: '3',
      status: 'APPLIED',
      dateApplied: new Date('2026-11-10T10:00:00Z'),
      createdAt: new Date('2026-11-10T10:00:00Z'),
      resumeVersionId: 'res-1',
      statusHistory: [],
      emailEvents: [],
    },
    {
      id: '4',
      status: 'WISHLIST',
      dateApplied: null,
      createdAt: new Date('2026-11-11T10:00:00Z'),
      resumeVersionId: null,
      statusHistory: [],
      emailEvents: [],
    },
  ];

  const sampleDocs: AnalyticsDocumentInput[] = [
    { id: 'res-1', name: 'SWE_v1.pdf', versionLabel: 'SWE v1', type: 'resume' },
    { id: 'res-2', name: 'Backend_v2.pdf', versionLabel: 'Backend v2', type: 'resume' },
  ];

  it('computes summary KPIs including response rate and average reply days', () => {
    const summary = computeAnalyticsSummary(sampleApps);
    expect(summary.totalApplications).toBe(4);
    expect(summary.appliedCount).toBe(3);
    expect(summary.offerCount).toBe(1);
    expect(summary.rejectedCount).toBe(1);
    // 2 out of 3 non-wishlist responded (Offer + Rejected) => 66.7%
    expect(summary.responseRate).toBe(66.7);
    // App 1 replied in 4 days, App 2 in 6 days => avg 5 days
    expect(summary.avgDaysToFirstReply).toBe(5);
  });

  it('computes funnel conversion stages', () => {
    const funnel = computeFunnel(sampleApps);
    const interviewStage = funnel.find((f) => f.status === 'INTERVIEW');
    expect(interviewStage?.reachedCount).toBe(1);
    expect(interviewStage?.conversionFromApplied).toBe(33.3);
  });

  it('computes weekly application counts', () => {
    const weekly = computeWeeklyActivity(sampleApps);
    expect(weekly.length).toBeGreaterThanOrEqual(2);
    const total = weekly.reduce((acc, w) => acc + w.applications, 0);
    expect(total).toBe(4);
  });

  it('computes resume version callback rates', () => {
    const perf = computeResumePerformance(sampleApps, sampleDocs);
    const res1 = perf.find((p) => p.documentId === 'res-1');
    const res2 = perf.find((p) => p.documentId === 'res-2');
    expect(res1?.totalApplications).toBe(2);
    expect(res1?.callbacks).toBe(1);
    expect(res1?.callbackRate).toBe(50);
    expect(res2?.callbacks).toBe(0);
    expect(res2?.callbackRate).toBe(0);
  });
});

describe('AES-256-GCM Token Encryption & Email Matching & Autofill Parsing', () => {
  it('encrypts and decrypts OAuth refresh tokens round-trip', () => {
    const secret = '1//0gFakeRefreshTokenForTesting12345';
    const encrypted = encryptToken(secret);
    expect(encrypted).not.toContain(secret);
    expect(encrypted.split(':').length).toBe(3);
    expect(decryptToken(encrypted)).toBe(secret);
  });

  it('matches recruiter email to company and discards unrelated emails', () => {
    const apps = [
      {
        id: 'app-1',
        company: 'Stripe',
        jobUrl: 'https://stripe.com/jobs/123',
        status: 'APPLIED' as const,
        updatedAt: new Date(),
      },
    ];

    const matched = matchEmailToApplication(
      apps,
      'recruiting@stripe.com',
      'Interview with Stripe',
      'We would like to schedule a phone screen.'
    );
    expect(matched?.id).toBe('app-1');

    const unrelated = matchEmailToApplication(
      apps,
      'newsletter@medium.com',
      'Top 10 JavaScript Tips',
      'Read our weekly digest.'
    );
    expect(unrelated).toBeNull();
  });

  it('uses word boundaries for look-alike names ("Meta" vs "metadata", "Stripe" vs "stripes")', () => {
    const apps = [
      {
        id: 'app-meta',
        company: 'Meta',
        jobUrl: 'https://metacareers.com/jobs/1',
        status: 'APPLIED' as const,
        updatedAt: new Date(),
      },
      {
        id: 'app-stripe',
        company: 'Stripe',
        jobUrl: 'https://stripe.com/jobs/1',
        status: 'APPLIED' as const,
        updatedAt: new Date(),
      },
    ];

    expect(
      matchEmailToApplication(
        apps,
        'digest@blog.io',
        'How metadata indexing works',
        'Learn about database metadata and zebra stripes.'
      )
    ).toBeNull();

    const snippetOnly = matchEmailWithSignal(
      apps,
      'noreply@greenhouse.io',
      'Application status update',
      'Thank you for applying to Meta for the engineering role.'
    );
    expect(snippetOnly?.application.id).toBe('app-meta');
    expect(snippetOnly?.strongSignal).toBe(false);

    const subjectMatch = matchEmailWithSignal(
      apps,
      'noreply@greenhouse.io',
      'Interview with Meta',
      'Please share your availability.'
    );
    expect(subjectMatch?.application.id).toBe('app-meta');
    expect(subjectMatch?.strongSignal).toBe(true);
  });

  it('parses job posting HTML for title, company, and source', () => {
    const html = `
      <html>
        <head>
          <meta property="og:title" content="Software Engineer Intern at Linear" />
          <title>Software Engineer Intern at Linear</title>
        </head>
        <body><h1>Software Engineer Intern</h1></body>
      </html>
    `;
    const result = parseJobHtml(html, 'https://boards.greenhouse.io/linear/jobs/123');
    expect(result.roleTitle).toBe('Software Engineer Intern');
    expect(result.company).toBe('Linear');
    expect(result.source).toBe('Greenhouse');
  });
});
