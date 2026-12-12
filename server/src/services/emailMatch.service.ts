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

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWordBoundaryMatch(text: string, term: string): boolean {
  if (!term) return false;
  return new RegExp('\\b' + escapeRegExp(term) + '\\b', 'i').test(text);
}

function normalizeCompanyTokens(company: string): string[] {
  const cleaned = company
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|corp|corporation|technologies|tech|labs|hq|co)\b/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  return cleaned.split(/\s+/).filter((t) => t.length >= 2);
}

export interface EmailMatchResult<T> {
  application: T;
  strongSignal: boolean;
}

/**
 * Matches a recruiter email to one of the user's applications using word-boundary
 * matching and distinguishes strong signals (sender domain or subject match)
 * from snippet-only matches.
 */
export function matchEmailWithSignal<
  T extends Pick<Application, 'id' | 'company' | 'jobUrl' | 'status' | 'updatedAt'>
>(
  applications: T[],
  sender: string,
  subject: string,
  snippet: string
): EmailMatchResult<T> | null {
  if (applications.length === 0) return null;

  const senderLower = sender.toLowerCase();
  const subjectLower = subject.toLowerCase();
  const snippetLower = snippet.toLowerCase();
  const senderDomain = extractDomain(senderLower);
  const haystack = `${senderLower} ${subjectLower} ${snippetLower}`;

  let bestMatch: T | null = null;
  let bestScore = 0;
  let bestStrongSignal = false;

  for (const app of applications) {
    let score = 0;
    let strongSignal = false;
    const companyLower = app.company.toLowerCase().trim();
    const tokens = normalizeCompanyTokens(app.company);

    // Full company name match on word boundaries
    if (companyLower.length >= 2) {
      if (hasWordBoundaryMatch(subjectLower, companyLower)) {
        score += 5;
        strongSignal = true;
      }
      if (hasWordBoundaryMatch(senderLower, companyLower)) {
        score += 4;
        strongSignal = true;
      }
      if (hasWordBoundaryMatch(snippetLower, companyLower)) {
        score += 2;
      }
    }

    // Domain match against company slug or jobUrl host
    if (senderDomain && !GENERIC_EMAIL_DOMAINS.has(senderDomain)) {
      const domainBase = senderDomain.split('.')[0];
      if (
        tokens.some(
          (t) =>
            domainBase === t ||
            (t.length >= 4 &&
              (domainBase === `${t}hq` || domainBase === `${t}app` || domainBase === `${t}careers`))
        )
      ) {
        score += 5;
        strongSignal = true;
      }
      if (app.jobUrl) {
        const jobHost = extractDomain(app.jobUrl);
        if (jobHost && !GENERIC_EMAIL_DOMAINS.has(jobHost) && jobHost === senderDomain) {
          score += 6;
          strongSignal = true;
        }
      }
    }

    // Multi-word company token fallback (word-boundary matched)
    if (score === 0 && tokens.length > 0) {
      const allInSubject = tokens.every((t) => hasWordBoundaryMatch(subjectLower, t));
      const allPresent = tokens.every((t) => hasWordBoundaryMatch(haystack, t));
      if (allInSubject) {
        score += 4;
        strongSignal = true;
      } else if (allPresent) {
        score += 2;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = app;
      bestStrongSignal = strongSignal;
    }
  }

  return bestScore >= 2 && bestMatch
    ? { application: bestMatch, strongSignal: bestStrongSignal }
    : null;
}

/**
 * Matches a recruiter email to one of the user's applications.
 * Returns null if no company matches (so unrelated personal emails are discarded).
 */
export function matchEmailToApplication<
  T extends Pick<Application, 'id' | 'company' | 'jobUrl' | 'status' | 'updatedAt'>
>(applications: T[], sender: string, subject: string, snippet: string): T | null {
  return matchEmailWithSignal(applications, sender, subject, snippet)?.application ?? null;
}
