/**
 * Smoke check for the lesson UI.
 *
 * The frontend has no test runner, so this renders LessonCard and LessonErrorCard
 * with react-dom/server and asserts the required sections and content are present.
 *
 * Run from frontend/:  npx tsx scripts/render-lesson-check.tsx
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { LessonCard, LessonErrorCard } from '../src/components/Home/LessonCard.tsx';
import { Lesson, decodeLessonCode, languageLabel } from '../src/lib/lesson.ts';

const lesson: Lesson = {
  topic: 'Two Pointers',
  introduction: {
    what_is: 'Two pointers walk through a list from two positions at the same time.',
    why_use: 'They replace nested loops with a single pass.',
    problem_it_solves: 'Checking pairs in a sorted array without O(n^2) work.',
  },
  theory: 'Start one pointer at the left end and one at the right end, then move them inward.',
  real_life_example: 'Two people reading a shelf from both ends meet in the middle.',
  code_example: {
    language: 'python',
    code: 'left, right = 0, len(nums) - 1\nwhile left < right:\n    left += 1  # move inward',
    explanation: ['Two indexes start at opposite ends.', 'Each step shrinks the search space.'],
  },
  dry_run: {
    sample_input: 'nums = [1, 2, 3]',
    steps: [
      { description: 'left points at 1, right points at 3.', state: 'left=0, right=2' },
      { description: 'Move left inward.', state: 'left=1, right=2' },
      { description: 'Pointers meet, so stop.', state: 'left=1, right=1' },
    ],
    result: 'Pair found',
  },
  complexity: {
    time: 'O(n)',
    space: 'O(1)',
    explanation: 'Each element is visited at most once and only two indexes are stored.',
  },
};

const requiredLabels = [
  'Beginner lesson',
  'Introduction',
  'What it is',
  'Why we use it',
  'What problem it solves',
  'Theory',
  'Real-life example',
  'Basic code example',
  'Dry run',
  'Complexity',
];

const html = renderToStaticMarkup(React.createElement(LessonCard, { lesson }));

// Code is rendered token by token, so compare against tag-free text.
const textOf = (markup: string): string =>
  markup
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&');

const text = textOf(html);

const missing = requiredLabels.filter((label) => !html.includes(label));
if (missing.length > 0) {
  throw new Error(`LessonCard is missing required sections: ${missing.join(', ')}`);
}

const requiredContent = [
  'Two Pointers',
  'Two pointers walk through a list',
  'left, right = 0, len(nums) - 1',
  'nums = [1, 2, 3]',
  'left=0, right=2',
  'Pair found',
  'O(n)',
  'O(1)',
];
const missingContent = requiredContent.filter((needle) => !text.includes(needle));
if (missingContent.length > 0) {
  throw new Error(`LessonCard is missing lesson content: ${missingContent.join(', ')}`);
}

// The code example must be highlighted per token, not dumped as one plain string.
if (!html.includes('#8A8A90')) {
  throw new Error('LessonCard code block is not syntax highlighted');
}

const errorHtml = renderToStaticMarkup(
  React.createElement(LessonErrorCard, { message: 'The lesson provider is unavailable.' })
);
if (!errorHtml.includes('Lesson unavailable') || !errorHtml.includes('provider is unavailable')) {
  throw new Error('LessonErrorCard does not render its failure message');
}

// Issue 1: escaped newlines from the provider render as real, indented lines.
const escapedCode =
  'class Node:\\n    def __init__(self, val):\\n        self.val = val\\n' +
  '\\n        self.next = None';
if (decodeLessonCode(escapedCode).split('\n').length !== 5) {
  throw new Error('decodeLessonCode did not restore line breaks');
}
if (!decodeLessonCode(escapedCode).includes('\n    def __init__')) {
  throw new Error('decodeLessonCode did not preserve indentation');
}
if (decodeLessonCode('a = 1\nb = 2') !== 'a = 1\nb = 2') {
  throw new Error('decodeLessonCode changed code that already has real line breaks');
}

const escapedLesson: Lesson = {
  ...lesson,
  code_example: { ...lesson.code_example, code: escapedCode },
};
const escapedText = textOf(renderToStaticMarkup(React.createElement(LessonCard, { lesson: escapedLesson })));
if (escapedText.includes('\\n')) {
  throw new Error('LessonCard still renders literal \\n characters');
}
if (!escapedText.includes('class Node:\n    def __init__')) {
  throw new Error('LessonCard did not render the decoded, indented code');
}

// Issue 2: the label and the highlighting follow the generated language.
const languages: Array<[Lesson['code_example']['language'], string, string]> = [
  ['java', 'Java', 'class Node {\n    int val;\n}'],
  ['cpp', 'C++', 'struct Node {\n    int val;\n};'],
];
for (const [codeLanguage, label, source] of languages) {
  if (languageLabel(codeLanguage) !== label) {
    throw new Error(`languageLabel(${codeLanguage}) is not ${label}`);
  }
  const javaLike: Lesson = {
    ...lesson,
    code_example: { ...lesson.code_example, language: codeLanguage, code: source },
  };
  const labeledHtml = renderToStaticMarkup(React.createElement(LessonCard, { lesson: javaLike }));
  if (!textOf(labeledHtml).includes(source)) {
    throw new Error(`LessonCard did not render ${label} code`);
  }
  if (!labeledHtml.includes(label)) {
    throw new Error(`LessonCard does not show the ${label} label`);
  }
}

// Issue 3: the consent card asks first and never submits a job itself. It imports
// no video client, and the only generation control is rendered in the accepted
// branch, so mounting the question cannot create a video job.
const consentSource = readFileSync(
  new URL('../src/components/Home/VideoConsent.tsx', import.meta.url),
  'utf8'
);
for (const needle of [
  'Yes, generate video',
  'No, continue with text',
  'setChoice(\'accepted\')',
]) {
  if (!consentSource.includes(needle)) {
    throw new Error(`VideoConsent is missing "${needle}"`);
  }
}
if (/createVideoJob|useChat/.test(consentSource)) {
  throw new Error('VideoConsent submits a video job instead of waiting for consent');
}
const acceptedBranch = consentSource.slice(
  consentSource.indexOf("choice === 'accepted'")
);
if (!acceptedBranch.slice(0, 400).includes('<WatchVideoButton')) {
  throw new Error('VideoConsent does not mount video generation only after "Yes"');
}

console.log(
  `LessonCard rendered ${requiredLabels.length} section labels and all lesson content; ` +
    'escaped newlines decode to indented lines, Java and C++ labels match their code, ' +
    'VideoConsent asks before generating, and LessonErrorCard renders its failure message.'
);
