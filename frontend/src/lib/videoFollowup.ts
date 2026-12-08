/**
 * Detection of contextual video-generation follow-up messages.
 *
 * These must never be sent through normal DSA topic detection or the
 * out-of-scope classifier: they refer to a lesson already produced in the
 * conversation.
 */

export function isVideoFollowup(text: string): boolean {
  const t = (text || '').trim().toLowerCase();
  if (!t) return false;
  const patterns: RegExp[] = [
    /\bgenerate\s+(a\s+)?video\b/,
    /\bmake\s+(a\s+)?video\b/,
    /\bcreate\s+(a\s+)?video\b/,
    /\bbuild\s+(a\s+)?video\b/,
    /\brender\s+(a\s+)?video\b/,
    /\bvideo\s+(on|for|of)\s+(this|that|above|it|topic|lesson)\b/,
    /\bexplain\b.*\b(animation|animate|visually)\b/,
    /\banimate\b/,
    /\bmake\b.*\banimation\b/,
    /\bgenerate\s+it\b/,
    /\byes[,\s]+generate\b/,
  ];
  return patterns.some((p) => p.test(t));
}

export interface PreviousLessonContext {
  lesson: any;
  videoRequest: any;
  topic: string;
  programmingLanguage: string;
  message: any;
  videoJobId?: string | null;
  videoUrl?: string | null;
}

/**
 * Find the most recent assistant message that carries a valid lesson + video
 * request, ignoring any lesson that is older than the most recent solution
 * message (so an unrelated old lesson is never reused after a solve request).
 */
export function findPreviousLessonContext(messages: any[]): PreviousLessonContext | null {
  if (!Array.isArray(messages) || messages.length === 0) return null;

  // Index of the most recent assistant message that produced a solution.
  let lastSolutionIndex = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m && m.role === 'assistant' && m.meta && m.meta.problem) {
      lastSolutionIndex = i;
      break;
    }
  }

  // Look for the most recent lesson after that solution message.
  for (let i = messages.length - 1; i > lastSolutionIndex; i--) {
    const m = messages[i];
    if (
      m &&
      m.role === 'assistant' &&
      m.meta &&
      m.meta.lesson &&
      m.meta.video_request
    ) {
      const vr = m.meta.video_request;
      return {
        lesson: m.meta.lesson,
        videoRequest: vr,
        topic: (m.meta.lesson && m.meta.lesson.topic) || 'this topic',
        programmingLanguage: (vr && vr.programming_language) || 'python',
        message: m,
        videoJobId: m.meta.video_job_id || null,
        videoUrl: m.meta.video_url || null,
      };
    }
  }
  return null;
}
