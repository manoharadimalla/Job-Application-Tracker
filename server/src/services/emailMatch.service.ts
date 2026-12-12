import { Application } from '@prisma/client';

const GENERIC_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
  'greenhouse.io',
  'lever.co',
  'ashbyhq.com',
  'myworkday.com',
  'workday.com',
  'icims.com',
  'smartrecruiters.com',
  'jobvite.com',
  'bamboohr.com',
  'linkedin.com',
]);

function extractDomain(emailOrUrl: string): string | null {
  try {
    if (emailOrUrl.includes('@')) {
      const match = emailOrUrl.match(/@([a-zA-Z0-9.-]+)/);
      return match ? match[1].toLowerCase() : null;
    }
    const url = new URL(emailOrUrl);
    return url.hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

function normalizeCompanyTokens(company: string): string[] {
  const cleaned = company
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|corp|corporation|technologies|tech|labs|hq|co)\b/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  return cleaned.split(/\s+/).filter((t) => t.length >= 2);
}

/**
 * Matches a recruiter email to one of the user's applications.
 * Returns null if no company matches (so unrelated personal emails are discarded).
 */
export function matchEmailToApplication<
  T extends Pick<Application, 'id' | 'company' | 'jobUrl' | 'status' | 'updatedAt'>
>(applications: T[], sender: string, subject: string, snippet: string): T | null {
  if (applications.length === 0) return null;

  const senderLower = sender.toLowerCase();
  const senderDomain = extractDomain(senderLower);
  const haystack = `${senderLower} ${subject.toLowerCase()} ${snippet.toLowerCase()}`;

  let bestMatch: T | null = null;
  let bestScore = 0;

  for (const app of applications) {
    let score = 0;
    const companyLower = app.company.toLowerCase().trim();
    const tokens = normalizeCompanyTokens(app.company);

    // Full company name match in subject or sender
    if (companyLower.length >= 2) {
      if (subject.toLowerCase().includes(companyLower)) score += 5;
      if (senderLower.includes(companyLower)) score += 4;
      if (snippet.toLowerCase().includes(companyLower)) score += 2;
    }

    // Domain match against company slug or jobUrl host
    if (senderDomain && !GENERIC_EMAIL_DOMAINS.has(senderDomain)) {
      const domainBase = senderDomain.split('.')[0];
      if (tokens.some((t) => domainBase.includes(t) || t.includes(domainBase))) {
        score += 5;
      }
      if (app.jobUrl) {
        const jobHost = extractDomain(app.jobUrl);
        if (jobHost && !GENERIC_EMAIL_DOMAINS.has(jobHost) && jobHost === senderDomain) {
          score += 6;
        }
      }
    }

    // Multi-word company token fallback
    if (score === 0 && tokens.length > 0) {
      const allPresent = tokens.every((t) => haystack.includes(t));
      if (allPresent) score += 2;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = app;
    }
  }

  return bestScore >= 2 ? bestMatch : null;
}
