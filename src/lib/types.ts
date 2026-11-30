export type Platform = 'instagram' | 'tiktok';

/** One comment after normalisation, regardless of which provider returned it. */
export interface Comment {
  id: string;
  username: string;
  text: string;
  isReply: boolean;
  timestamp?: string;
}

export type RunStatus = 'READY' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'TIMED-OUT' | 'ABORTED' | string;

export interface StartRunResponse {
  runId: string;
  provider: string;
  platform: Platform;
}

export interface RunStatusResponse {
  status: RunStatus;
  done: boolean;
  costUsd: number | null;
  /** Present only once the run has succeeded. */
  comments?: Comment[];
  stats?: { rawItems: number; errorItems: number; duplicates: number };
  /** Shown with the results when they may be incomplete. */
  warning?: string;
  error?: string;
}
