import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  Code2,
  Gauge,
  Lightbulb,
  ListOrdered,
  Sparkles,
} from 'lucide-react';
import { CodeBlock } from '../../lib/markdown.tsx';
import { Lesson, decodeLessonCode, languageLabel } from '../../lib/lesson.ts';

/**
 * Structured rendering of an AI-generated lesson.
 *
 * Sections follow the tutor contract: introduction, theory, real-life example,
 * basic code example, dry run and complexity. The video for the lesson is rendered
 * by WatchVideoButton below the card.
 */
export const LessonCard: React.FC<{ lesson: Lesson }> = ({ lesson }) => {
  const intro = lesson.introduction;
  const code = lesson.code_example;
  const dryRun = lesson.dry_run;
  const complexity = lesson.complexity;
  // Real line breaks for both rendering and the copy button, decoded once here so
  // the label, the highlighting and the copied source all describe the same code.
  const codeText = decodeLessonCode(code.code);

  return (
    <div className="w-full my-2 rounded-[20px] bg-white/85 border border-black/[0.08] shadow-xs overflow-hidden">
      {/* Header */}
      <div
        className="px-4 py-3 border-b border-black/[0.06] flex items-center justify-between gap-3"
        style={{
          background:
            'linear-gradient(90deg, rgba(108,92,255,0.08) 0%, rgba(60,200,255,0.05) 55%, rgba(255,255,255,0) 100%)',
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-6 h-6 rounded-[8px] p-[1.5px] shrink-0"
            style={{
              background: 'linear-gradient(135deg, #B33CF0 0%, #6C5CFF 50%, #3CC8FF 100%)',
            }}
          >
            <span className="w-full h-full bg-white rounded-[7px] flex items-center justify-center text-[#6C5CFF]">
              <BookOpen className="w-3.5 h-3.5" />
            </span>
          </span>
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8A8A90]">
              Beginner lesson
            </div>
            <h3 className="text-[15px] font-semibold text-[#111113] truncate">{lesson.topic}</h3>
          </div>
        </div>

        <span className="text-[10px] uppercase font-mono tracking-wider font-semibold text-[#6C5CFF] bg-[#6C5CFF]/10 px-2 py-0.5 rounded-full shrink-0">
          tutor
        </span>
      </div>

      <div className="px-4 py-3.5 space-y-4">
        {/* 1. Introduction */}
        <Section icon={<BookOpen className="w-3 h-3" />} title="Introduction">
          <IntroLine label="What it is" text={intro.what_is} />
          <IntroLine label="Why we use it" text={intro.why_use} />
          <IntroLine label="What problem it solves" text={intro.problem_it_solves} />
        </Section>

        {/* 2. Theory */}
        <Section icon={<Lightbulb className="w-3 h-3" />} title="Theory">
          <p className="whitespace-pre-wrap text-[#333339]">{lesson.theory}</p>
        </Section>

        {/* 3. Real-life example */}
        <Section icon={<Sparkles className="w-3 h-3" />} title="Real-life example">
          <div className="rounded-[12px] bg-[#F7F7F8] border border-black/[0.04] p-3 text-[13px] leading-relaxed text-[#44444C] whitespace-pre-wrap">
            {lesson.real_life_example}
          </div>
        </Section>

        {/* 4. Basic code example */}
        <Section
          icon={<Code2 className="w-3 h-3" />}
          title="Basic code example"
          subtitle={languageLabel(code.language)}
        >
          <CodeBlock language={code.language} code={codeText} highlight />
          {code.explanation.length > 0 && (
            <ul className="space-y-1 pl-4 list-disc marker:text-[#6C5CFF] text-[13px] text-[#44444C]">
              {code.explanation.map((line, idx) => (
                <li key={idx}>{line}</li>
              ))}
            </ul>
          )}
        </Section>

        {/* 5. Dry run */}
        <Section icon={<ListOrdered className="w-3 h-3" />} title="Dry run">
          <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-[#55555D]">
            <span className="font-semibold text-[#111113]">Sample input</span>
            <code className="px-1.5 py-0.5 rounded-[6px] bg-[#E8E8EC] text-[#5540E0] font-mono text-[12px] border border-[#DBDDE3]">
              {dryRun.sample_input}
            </code>
          </div>

          <ol className="space-y-2 mt-1">
            {dryRun.steps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#111113] text-white text-[10px] font-semibold flex items-center justify-center shrink-0 mt-0.5 select-none">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-[#333339] leading-relaxed">{step.description}</p>
                  {step.state && (
                    <div className="mt-1 inline-block px-2 py-1 rounded-[8px] bg-[#16161A] text-[#A5F3FC] font-mono text-[11.5px] overflow-x-auto max-w-full">
                      {step.state}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>

          {dryRun.result && (
            <div className="mt-1 flex flex-wrap items-baseline gap-1.5 text-[12.5px] text-[#55555D]">
              <span className="font-semibold text-[#111113]">Result</span>
              <span className="text-[#333339]">{dryRun.result}</span>
            </div>
          )}
        </Section>

        {/* 6. Complexity */}
        <Section icon={<Gauge className="w-3 h-3" />} title="Complexity">
          <div className="flex flex-wrap gap-1.5">
            <ComplexityChip label="Time" value={complexity.time} />
            <ComplexityChip label="Space" value={complexity.space} />
          </div>
          <p className="text-[13px] text-[#44444C] leading-relaxed">{complexity.explanation}</p>
        </Section>
      </div>
    </div>
  );
};

const Section: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ icon, title, subtitle, children }) => (
  <section className="border-t border-black/[0.06] pt-3.5 first:border-0 first:pt-0">
    <div className="flex items-center gap-2 mb-2">
      <span className="w-5 h-5 rounded-md bg-[#6C5CFF]/10 text-[#6C5CFF] flex items-center justify-center shrink-0">
        {icon}
      </span>
      <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#111113]">{title}</h4>
      {subtitle ? (
        <span className="text-[10px] font-mono text-[#8A8A90] uppercase tracking-wider">
          {subtitle}
        </span>
      ) : null}
    </div>
    <div className="space-y-2">{children}</div>
  </section>
);

const IntroLine: React.FC<{ label: string; text: string }> = ({ label, text }) => (
  <p className="text-[13px] text-[#333339] leading-relaxed">
    <span className="font-semibold text-[#111113]">{label}: </span>
    {text}
  </p>
);

const ComplexityChip: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#6C5CFF]/[0.08] border border-[#6C5CFF]/20 text-[11.5px] text-[#4B3FC4]">
    <span className="font-semibold uppercase tracking-wider text-[10px]">
      {label}
    </span>
    <span className="font-mono">{value}</span>
  </span>
);

/**
 * Shown when lesson generation failed. It never pretends a partial lesson exists.
 */
export const LessonErrorCard: React.FC<{ message?: string | null }> = ({ message }) => (
  <div
    role="status"
    className="w-full my-2 rounded-[16px] bg-[#FDF5F6] border border-[#D9485F]/25 p-3 flex items-start gap-2.5"
  >
    <AlertTriangle className="w-4 h-4 text-[#D9485F] mt-0.5 shrink-0" />
    <div className="min-w-0">
      <div className="text-[12px] font-semibold text-[#7A2733]">Lesson unavailable</div>
      <p className="text-[12.5px] text-[#7A2733]/90 leading-relaxed mt-0.5">
        {message || 'Pebble could not generate this lesson right now. Please try again.'}
      </p>
    </div>
  </div>
);
