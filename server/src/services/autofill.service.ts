import dns from 'dns/promises';
import net from 'net';
import * as cheerio from 'cheerio';
import { AppError } from '../middleware/errorHandler';

const MAX_REDIRECT_HOPS = 3;
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB

export interface AutofillResult {
  company: string;
  roleTitle: string;
  location: string;
  source: string;
}

export function isPrivateIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, '');
  if (net.isIPv4(clean)) {
    const [a, b] = clean.split('.').map(Number);
    return (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  const lower = clean.toLowerCase();
  return (
    lower === '::1' ||
    lower === '::' ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('fe80') ||
    lower.startsWith('::ffff:')
  );
}

export async function assertPublicUrl(u: URL): Promise<void> {
  if (!['http:', 'https:'].includes(u.protocol)) {
    throw new AppError(400, 'Unsupported URL');
  }
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (!host) {
    throw new AppError(400, 'Invalid job URL');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new AppError(400, 'Unsupported or private job URL');
    }
    return;
  }
  const addrs = await dns.lookup(host, { all: true });
  if (addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address))) {
    throw new AppError(400, 'Unsupported or private job URL');
  }
}

async function safeFetch(
  start: URL,
  signal: AbortSignal
): Promise<{ response: Response; finalUrl: URL }> {
  let current = start;
  for (let hop = 0; hop < MAX_REDIRECT_HOPS; hop++) {
    await assertPublicUrl(current);
    const res = await fetch(current.toString(), {
      signal,
      redirect: 'manual',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; JobTrackerBot/1.0; +https://github.com/job-tracker)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      current = new URL(res.headers.get('location')!, current);
      continue;
    }
    return { response: res, finalUrl: current };
  }
  throw new AppError(400, 'Too many redirects');
}

async function readBodyCapped(response: Response, maxBytes = MAX_BODY_BYTES): Promise<string> {
  if (!response.body) {
    const text = await response.text();
    return text.slice(0, maxBytes);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      const remaining = maxBytes - totalBytes;
      if (value.byteLength >= remaining) {
        chunks.push(value.subarray(0, remaining));
        totalBytes += remaining;
        await reader.cancel().catch(() => {});
        break;
      }

      chunks.push(value);
      totalBytes += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks, totalBytes).toString('utf8');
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

  await assertPublicUrl(parsed);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const { response, finalUrl } = await safeFetch(parsed, controller.signal);

    if (!response.ok) {
      return {
        company: '',
        roleTitle: '',
        location: '',
        source: detectSource(finalUrl.hostname),
      };
    }

    const html = await readBodyCapped(response, MAX_BODY_BYTES);
    return parseJobHtml(html, finalUrl.toString());
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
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
