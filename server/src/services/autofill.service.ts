import * as cheerio from 'cheerio';
import { AppError } from '../middleware/errorHandler';

export interface AutofillResult {
  company: string;
  roleTitle: string;
  location: string;
  source: string;
}

function isPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.startsWith('10.') ||
    lower.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)
  ) {
    return true;
  }
  return false;
}

function detectSource(hostname: string): string {
  const lower = hostname.toLowerCase();
  if (lower.includes('linkedin.com')) return 'LinkedIn';
  if (lower.includes('greenhouse.io')) return 'Greenhouse';
  if (lower.includes('lever.co')) return 'Lever';
  if (lower.includes('ashbyhq.com')) return 'Ashby';
  if (lower.includes('workday')) return 'Workday';
  if (lower.includes('indeed.com')) return 'Indeed';
  if (lower.includes('wellfound.com') || lower.includes('angel.co')) return 'Wellfound';
  return 'Careers Page';
}

function cleanText(text: string | undefined): string {
  return (text || '').replace(/\s+/g, ' ').trim();
}

export function parseJobHtml(html: string, urlString: string): AutofillResult {
  const parsedUrl = new URL(urlString);
  const $ = cheerio.load(html);

  const ogTitle = cleanText($('meta[property="og:title"]').attr('content'));
  const ogSiteName = cleanText($('meta[property="og:site_name"]').attr('content'));
  const titleTag = cleanText($('title').text());
  const h1Text = cleanText($('h1').first().text());

  let roleTitle = h1Text || ogTitle || titleTag;
  let company = ogSiteName;

  // Common pattern: "Software Engineer at Acme Corp" or "Software Engineer - Acme Corp | LinkedIn"
  const candidate = ogTitle || titleTag;
  if (candidate) {
    const atMatch = candidate.match(/^(.+?)\s+at\s+([^|\-–—]+)/i);
    if (atMatch) {
      roleTitle = roleTitle || cleanText(atMatch[1]);
      if (!company) company = cleanText(atMatch[2]);
    } else {
      const parts = candidate.split(/\s*[|\-–—]\s*/).map(cleanText).filter(Boolean);
      if (parts.length >= 2) {
        if (!roleTitle) roleTitle = parts[0];
        if (!company) {
          company = parts[1].replace(/^(LinkedIn|Indeed|Glassdoor|Greenhouse|Lever)$/i, '').trim() || parts[parts.length - 1];
        }
      }
    }
  }

  // Greenhouse / Lever URL fallback for company slug
  if (!company) {
    const host = parsedUrl.hostname.toLowerCase();
    if (host.includes('greenhouse.io') || host.includes('lever.co') || host.includes('ashbyhq.com')) {
      const firstSegment = parsedUrl.pathname.split('/').filter(Boolean)[0];
      if (firstSegment) {
        company = firstSegment.charAt(0).toUpperCase() + firstSegment.slice(1);
      }
    }
  }

  // Try to extract location from common selectors or meta tags
  const location =
    cleanText($('[class*="location"]').first().text()) ||
    cleanText($('meta[name="geo.placename"]').attr('content')) ||
    '';

  return {
    company: company.slice(0, 120),
    roleTitle: roleTitle.slice(0, 160),
    location: location.slice(0, 120),
    source: detectSource(parsedUrl.hostname),
  };
}

export async function autofillFromJobUrl(jobUrl: string): Promise<AutofillResult> {
  let parsed: URL;
  try {
    parsed = new URL(jobUrl);
  } catch {
    throw new AppError(400, 'Invalid job URL');
  }

  if (!['http:', 'https:'].includes(parsed.protocol) || isPrivateHost(parsed.hostname)) {
    throw new AppError(400, 'Unsupported or private job URL');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; JobTrackerBot/1.0; +https://github.com/job-tracker)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });

    if (!response.ok) {
      return {
        company: '',
        roleTitle: '',
        location: '',
        source: detectSource(parsed.hostname),
      };
    }

    const html = await response.text();
    return parseJobHtml(html, parsed.toString());
  } catch {
    return {
      company: '',
      roleTitle: '',
      location: '',
      source: detectSource(parsed.hostname),
    };
  } finally {
    clearTimeout(timeout);
  }
}
