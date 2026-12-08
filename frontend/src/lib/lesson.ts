/**
 * Types for the structured lessons returned by POST /ask.
 *
 * Mirrors backend/app/schemas/lesson.py.
 */

export interface LessonIntroduction {
  what_is: string;
  why_use: string;
  problem_it_solves: string;
}

export interface LessonCodeExample {
  language: string;
  code: string;
  explanation: string[];
}

export interface LessonDryRunStep {
  description: string;
  state?: string | null;
}

export interface LessonDryRun {
  sample_input: string;
  steps: LessonDryRunStep[];
  result?: string | null;
}

export interface LessonComplexity {
  time: string;
  space: string;
  explanation: string;
}

export interface Lesson {
  topic: string;
  introduction: LessonIntroduction;
  theory: string;
  real_life_example: string;
  code_example: LessonCodeExample;
  dry_run: LessonDryRun;
  complexity: LessonComplexity;
}

/**
 * Turn escaped newline sequences in a snippet into real line breaks.
 *
 * A provider can double-encode the code string, so the lesson arrives with a
 * literal `\n` and renders as one long line. Decoding only runs when the snippet
 * has no real line break at all, which can never damage genuine multi-line code
 * and cannot decode the same text twice.
 */
export function decodeLessonCode(code?: string | null): string {
  if (!code) return '';
  if (code.includes('\n') || code.includes('\r')) return code;
  if (!code.includes('\\n') && !code.includes('\\r')) return code;
  return code
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\n')
    .replace(/\\t/g, '\t');
}

const LANGUAGE_LABELS: Record<string, string> = {
  python: 'Python',
  py: 'Python',
  java: 'Java',
  cpp: 'C++',
  'c++': 'C++',
  c: 'C',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
};

/** Display name for a code example's language ("cpp" -> "C++"). */
export function languageLabel(language?: string | null): string {
  const clean = (language || '').trim().toLowerCase();
  if (!clean) return 'Code';
  return LANGUAGE_LABELS[clean] || clean.charAt(0).toUpperCase() + clean.slice(1);
}
