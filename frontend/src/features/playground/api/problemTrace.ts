import { request } from '../../../lib/api.ts';
import { Trace } from '../trace/schema';

export interface ProblemTraceRequest {
  statement?: string;
  code?: string;
  language?: string;
  sampleInput: string;
}

export interface ProblemTraceResponse {
  status: 'ok' | 'error';
  trace?: Trace;
  trace_steps?: Array<Record<string, unknown>>;
  code?: string;
  language?: string;
  title?: string;
  why?: string;
  cached?: boolean;
  error?: string;
  details?: string;
}

export function fetchProblemTrace(
  payload: ProblemTraceRequest,
  signal?: AbortSignal
): Promise<ProblemTraceResponse> {
  return request<ProblemTraceResponse>('/playground/problem', {
    method: 'POST',
    body: payload,
    auth: true,
    signal,
  });
}
