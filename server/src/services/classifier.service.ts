import { EmailClassification } from '@prisma/client';
import { env } from '../config/env';

export interface ClassificationResult {
  classification: EmailClassification;
  confidence: number;
  matchedKeywords: string[];
  needsReview: boolean;
}

interface KeywordRule {
  phrase: string;
  weight: number;
}

const CLASSIFICATION_RULES: Record<Exclude<EmailClassification, 'other'>, KeywordRule[]> = {
  offer: [
    { phrase: 'pleased to offer', weight: 3.0 },
    { phrase: 'delighted to offer', weight: 3.0 },
    { phrase: 'offer letter', weight: 3.0 },
    { phrase: 'we would like to offer', weight: 3.0 },
    { phrase: 'extend an offer', weight: 2.8 },
    { phrase: 'formal offer', weight: 2.6 },
    { phrase: 'congratulations on your offer', weight: 3.0 },
    { phrase: 'compensation package', weight: 2.0 },
  ],
  interview: [
    { phrase: 'schedule an interview', weight: 2.8 },
    { phrase: 'invite you to interview', weight: 2.8 },
    { phrase: 'interview invitation', weight: 2.8 },
    { phrase: 'next round', weight: 2.2 },
    { phrase: 'phone screen', weight: 2.4 },
    { phrase: 'technical interview', weight: 2.6 },
    { phrase: 'hiring manager', weight: 1.6 },
    { phrase: 'availability', weight: 1.4 },
    { phrase: 'schedule a call', weight: 1.8 },
    { phrase: 'meet the team', weight: 1.8 },
    { phrase: 'onsite interview', weight: 2.8 },
    { phrase: 'final round', weight: 2.5 },
  ],
  assessment: [
    { phrase: 'online assessment', weight: 2.8 },
    { phrase: 'coding challenge', weight: 2.8 },
    { phrase: 'hackerrank', weight: 2.8 },
    { phrase: 'codility', weight: 2.8 },
    { phrase: 'codesignal', weight: 2.8 },
    { phrase: 'take-home', weight: 2.4 },
    { phrase: 'take home assignment', weight: 2.6 },
    { phrase: 'technical assessment', weight: 2.6 },
    { phrase: 'karat', weight: 2.2 },
    { phrase: 'complete the assessment', weight: 2.5 },
  ],
  rejection: [
    { phrase: 'regret to inform', weight: 3.0 },
    { phrase: 'unfortunately', weight: 1.4 },
    { phrase: 'not moving forward', weight: 2.8 },
    { phrase: 'other candidates', weight: 2.5 },
    { phrase: 'decided not to proceed', weight: 3.0 },
    { phrase: 'will not be progressing', weight: 2.8 },
    { phrase: 'unable to move forward', weight: 2.8 },
    { phrase: 'not selected', weight: 2.6 },
    { phrase: 'filled the position', weight: 2.5 },
    { phrase: 'pursue other applicants', weight: 2.8 },
  ],
  application_received: [
    { phrase: 'thank you for applying', weight: 2.6 },
    { phrase: 'thanks for applying', weight: 2.6 },
    { phrase: 'thank you for your interest', weight: 2.2 },
    { phrase: 'we received your application', weight: 2.8 },
    { phrase: 'we have received your application', weight: 2.8 },
    { phrase: 'application received', weight: 2.6 },
    { phrase: 'application confirmation', weight: 2.6 },
    { phrase: 'received your resume', weight: 2.2 },
    { phrase: 'successfully submitted', weight: 2.0 },
    { phrase: 'reviewing your application', weight: 2.0 },
  ],
};

export const LOW_CONFIDENCE_THRESHOLD = 0.6;

/**
 * Classifies a recruiter email using weighted rule matching (subject weighted 2.0x over snippet).
 */
export function classifyEmailRuleBased(subject: string, snippet: string): ClassificationResult {
  const normSubject = subject.toLowerCase();
  const normSnippet = snippet.toLowerCase();

  const categoryResults: Array<{
    category: Exclude<EmailClassification, 'other'>;
    score: number;
    matches: string[];
  }> = [];

  for (const [category, rules] of Object.entries(CLASSIFICATION_RULES) as Array<
    [Exclude<EmailClassification, 'other'>, KeywordRule[]]
  >) {
    let score = 0;
    const matches: string[] = [];

    for (const rule of rules) {
      let matched = false;
      if (normSubject.includes(rule.phrase)) {
        score += rule.weight * 2.0;
        matched = true;
      }
      if (normSnippet.includes(rule.phrase)) {
        score += rule.weight;
        matched = true;
      }
      if (matched) {
        matches.push(rule.phrase);
      }
    }

    categoryResults.push({ category, score, matches });
  }

  // Prevent confirmation emails from triggering a rejection solely via "unfortunately"
  const appReceived = categoryResults.find((r) => r.category === 'application_received');
  const rejection = categoryResults.find((r) => r.category === 'rejection');
  if (
    appReceived &&
    appReceived.score > 0 &&
    rejection &&
    rejection.matches.length === 1 &&
    rejection.matches[0] === 'unfortunately'
  ) {
    rejection.score = 0;
    rejection.matches = [];
  }

  let bestClass: EmailClassification = 'other';
  let bestScore = 0;
  let secondBestScore = 0;
  let bestMatches: string[] = [];

  for (const entry of categoryResults) {
    if (entry.score > bestScore) {
      secondBestScore = bestScore;
      bestScore = entry.score;
      bestClass = entry.category;
      bestMatches = entry.matches;
    } else if (entry.score > secondBestScore) {
      secondBestScore = entry.score;
    }
  }

  if (bestScore === 0) {
    return {
      classification: 'other',
      confidence: 0.1,
      matchedKeywords: [],
      needsReview: true,
    };
  }

  // Normalize score to 0..0.99; penalize ambiguity if another class also scored closely
  const margin = bestScore - secondBestScore;
  const rawConfidence = Math.min(0.99, 0.35 + bestScore * 0.12 + margin * 0.05);
  const confidence = Math.round(rawConfidence * 100) / 100;

  return {
    classification: bestClass,
    confidence,
    matchedKeywords: bestMatches,
    needsReview: bestClass !== 'application_received' && confidence < LOW_CONFIDENCE_THRESHOLD,
  };
}

/**
 * Optional Phase 2 LLM fallback when rule-based confidence is low and OPENAI_API_KEY is configured.
 */
export async function classifyEmailWithFallback(
  subject: string,
  snippet: string
): Promise<ClassificationResult> {
  const ruleResult = classifyEmailRuleBased(subject, snippet);
  if (!ruleResult.needsReview || !env.OPENAI_API_KEY) {
    return ruleResult;
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0,
        messages: [
          {
            role: 'system',
            content:
              'Classify this job application email into one of: interview, assessment, rejection, offer, application_received, other. Reply ONLY with JSON: {"classification": "...", "confidence": 0.0-1.0}.',
          },
          {
            role: 'user',
            content: `Subject: ${subject}\nSnippet: ${snippet}`,
          },
        ],
      }),
    });

    if (!response.ok) return ruleResult;
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return ruleResult;

    const parsed = JSON.parse(content) as {
      classification?: EmailClassification;
      confidence?: number;
    };
    const validClasses: EmailClassification[] = [
      'interview',
      'assessment',
      'rejection',
      'offer',
      'application_received',
      'other',
    ];
    if (parsed.classification && validClasses.includes(parsed.classification)) {
      const confidence = Math.max(0, Math.min(1, Number(parsed.confidence ?? 0.75)));
      return {
        classification: parsed.classification,
        confidence,
        matchedKeywords: [...ruleResult.matchedKeywords, 'llm_fallback'],
        needsReview: confidence < LOW_CONFIDENCE_THRESHOLD,
      };
    }
  } catch {
    // Fall back silently to rule-based result
  }

  return ruleResult;
}
