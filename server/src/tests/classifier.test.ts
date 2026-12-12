import { classifyEmailRuleBased } from '../services/classifier.service';
import { EmailClassification } from '@prisma/client';

interface SampleEmail {
  name: string;
  subject: string;
  snippet: string;
  expected: EmailClassification;
}

const SAMPLE_EMAILS: SampleEmail[] = [
  // Interviews (7)
  {
    name: 'Interview invite with availability request',
    subject: 'Invitation to interview with Stripe Engineering',
    snippet: 'We would love to invite you to interview. Please share your availability for next week.',
    expected: 'interview',
  },
  {
    name: 'Phone screen invitation',
    subject: 'Phone Screen - Software Engineer Intern at Figma',
    snippet: 'Hi Alex, our recruiting team wants to schedule an interview for a 30-minute phone screen.',
    expected: 'interview',
  },
  {
    name: 'Next round scheduling',
    subject: 'Moving to the next round at Linear',
    snippet: 'Congratulations! We would like to schedule a call with the hiring manager.',
    expected: 'interview',
  },
  {
    name: 'Technical interview loop',
    subject: 'Your Technical Interview with Datadog',
    snippet: 'Please confirm your availability for your upcoming technical interview and meet the team.',
    expected: 'interview',
  },
  {
    name: 'Final round onsite',
    subject: 'Final Round Onsite Interview - Vercel',
    snippet: 'We are excited to invite you to interview for the final round.',
    expected: 'interview',
  },
  {
    name: 'Recruiter chat',
    subject: 'Acme Corp: Schedule an interview',
    snippet: 'Let us know times that work to meet the team.',
    expected: 'interview',
  },
  {
    name: 'Hiring manager screen',
    subject: 'Next Round with Hiring Manager',
    snippet: 'We would like to schedule a call to discuss your background.',
    expected: 'interview',
  },

  // Assessments (6)
  {
    name: 'HackerRank coding challenge',
    subject: 'Your HackerRank Coding Challenge from Robinhood',
    snippet: 'Please complete the assessment within 7 days.',
    expected: 'assessment',
  },
  {
    name: 'Online assessment invite',
    subject: 'Action Required: Online Assessment for Backend Intern',
    snippet: 'You have been invited to our technical assessment on Codility.',
    expected: 'assessment',
  },
  {
    name: 'CodeSignal evaluation',
    subject: 'CodeSignal General Coding Assessment - Coinbase',
    snippet: 'Please complete the online assessment at your earliest convenience.',
    expected: 'assessment',
  },
  {
    name: 'Take-home assignment',
    subject: 'Next Steps: Take-Home Assignment',
    snippet: 'We are sending over a short take-home coding challenge to review.',
    expected: 'assessment',
  },
  {
    name: 'Karat technical assessment',
    subject: 'Karat Technical Assessment Invitation',
    snippet: 'Complete the assessment to move forward in our process.',
    expected: 'assessment',
  },
  {
    name: 'Codility link',
    subject: 'Codility Test Link - Notion',
    snippet: 'Thank you for your interest. Here is your coding challenge link.',
    expected: 'assessment',
  },

  // Rejections (7)
  {
    name: 'Standard regret rejection',
    subject: 'Update on your application to Airbnb',
    snippet: 'We regret to inform you that we are not moving forward with your candidacy.',
    expected: 'rejection',
  },
  {
    name: 'Other candidates chosen',
    subject: 'Your application at Meta',
    snippet: 'Unfortunately, we have decided to move forward with other candidates whose experience matches closer.',
    expected: 'rejection',
  },
  {
    name: 'Decided not to proceed',
    subject: 'Application status update - Netflix',
    snippet: 'After careful review, we have decided not to proceed with your application.',
    expected: 'rejection',
  },
  {
    name: 'Position filled',
    subject: 'Regarding Software Engineer Intern at Dropbox',
    snippet: 'Unfortunately, we have filled the position and are unable to move forward.',
    expected: 'rejection',
  },
  {
    name: 'Not selected',
    subject: 'Thank you from Cloudflare',
    snippet: 'We regret to inform you that you were not selected for this role.',
    expected: 'rejection',
  },
  {
    name: 'Will not be progressing',
    subject: 'Candidate Update: Spotify',
    snippet: 'We will not be progressing your application to the next stage and will pursue other applicants.',
    expected: 'rejection',
  },
  {
    name: 'Subject-level rejection notice',
    subject: 'Update: Not moving forward with your application',
    snippet: 'Thank you for taking the time to apply.',
    expected: 'rejection',
  },

  // Offers (6)
  {
    name: 'Pleased to offer',
    subject: 'Offer Letter from Vercel!',
    snippet: 'We are pleased to offer you the position of Frontend Platform Intern.',
    expected: 'offer',
  },
  {
    name: 'Would like to offer',
    subject: 'Exciting News: Formal Offer from Stripe',
    snippet: 'We would like to offer you a full-time role along with this compensation package.',
    expected: 'offer',
  },
  {
    name: 'Delighted to offer',
    subject: 'Congratulations on your offer at Linear',
    snippet: 'We are delighted to extend an offer to join our engineering team.',
    expected: 'offer',
  },
  {
    name: 'Formal offer letter attached',
    subject: 'Your Official Offer Letter - Figma',
    snippet: 'Please review the attached formal offer and compensation package details.',
    expected: 'offer',
  },
  {
    name: 'Extend an offer',
    subject: 'Next Steps: Offer from Datadog',
    snippet: 'Following your interviews, our team would like to extend an offer.',
    expected: 'offer',
  },
  {
    name: 'Internship offer',
    subject: 'Summer Internship Offer Letter',
    snippet: 'We are pleased to offer you an internship with our platform group.',
    expected: 'offer',
  },

  // Application Received (5)
  {
    name: 'Standard application confirmation',
    subject: 'Thank you for applying to Anthropic',
    snippet: 'We received your application for the Software Engineer role and our team is reviewing it.',
    expected: 'application_received',
  },
  {
    name: 'Thanks for applying',
    subject: 'Thanks for applying to GitHub!',
    snippet: 'Your application was successfully submitted. We will reach out if there is a fit.',
    expected: 'application_received',
  },
  {
    name: 'Application received Greenhouse',
    subject: 'Application Received: Backend Engineer at Supabase',
    snippet: 'We are currently reviewing your application and received your resume.',
    expected: 'application_received',
  },
  {
    name: 'Submission confirmation',
    subject: 'We received your application - OpenAI',
    snippet: 'Thank you for applying. Our recruiting team will review your submission.',
    expected: 'application_received',
  },
  {
    name: 'Resume received confirmation',
    subject: 'Application confirmation from Snowflake',
    snippet: 'We received your resume and successfully submitted your profile.',
    expected: 'application_received',
  },

  // Other / Ambiguous (2)
  {
    name: 'Unrelated newsletter',
    subject: 'Weekly Engineering Blog Digest',
    snippet: 'Check out our latest posts on distributed systems and PostgreSQL indexing.',
    expected: 'other',
  },
  {
    name: 'Generic recruiter outreach without stage keywords',
    subject: 'Hello from Acme Careers',
    snippet: 'Stay connected with our talent community for upcoming campus events.',
    expected: 'other',
  },
];

describe('Rule-based Email Classifier (33 sample emails)', () => {
  it('has at least 30 test email samples', () => {
    expect(SAMPLE_EMAILS.length).toBeGreaterThanOrEqual(30);
  });

  it.each(SAMPLE_EMAILS)(
    'classifies "$name" as $expected',
    ({ subject, snippet, expected }) => {
      const result = classifyEmailRuleBased(subject, snippet);
      expect(result.classification).toBe(expected);
      expect(result.confidence).toBeGreaterThanOrEqual(0);
      expect(result.confidence).toBeLessThanOrEqual(1);
    }
  );

  it('weights subject keyword matches higher than body-only matches', () => {
    const subjectMatch = classifyEmailRuleBased(
      'Schedule an interview with Acme',
      'Looking forward to chatting.'
    );
    const bodyOnlyMatch = classifyEmailRuleBased(
      'Hello from Acme',
      'We would like to schedule an interview.'
    );
    expect(subjectMatch.confidence).toBeGreaterThan(bodyOnlyMatch.confidence);
  });

  it('flags ambiguous / unrecognized emails for user review', () => {
    const result = classifyEmailRuleBased(
      'Quick question about your profile',
      'Could you confirm your graduation month?'
    );
    expect(result.classification).toBe('other');
    expect(result.needsReview).toBe(true);
  });

  it('never classifies application_received confirmation emails as rejection due to "unfortunately"', () => {
    const result = classifyEmailRuleBased(
      'Thank you for applying to Stripe',
      'We received your application. Unfortunately, due to high volume we cannot respond to every candidate individually.'
    );
    expect(result.classification).toBe('application_received');
  });
});
