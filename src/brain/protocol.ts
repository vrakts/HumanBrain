import type { BrainErrorKind, ScoreRequest, ScoreResponse } from './types';

export type WorkerRequest = { id: number; type: 'score' | 'check'; src: string; req: ScoreRequest };

export type WorkerResponse =
  | { id: number; ok: true; res?: ScoreResponse }
  | { id: number; ok: false; kind: BrainErrorKind; message: string; line?: number };
