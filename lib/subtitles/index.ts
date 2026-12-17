export { decodeText } from './decode.ts';
export { tokenize } from './normalize.ts';
export { MAX_SUBTITLE_BYTES, parseSubtitles, titleFromName } from './parse.ts';
export type { ParseReason, SubtitleFile, SubtitleLine } from './parse.ts';
export { MIN_SCORE, buildIndex, lineAt, locate } from './matcher.ts';
export type { Confidence, Located, SubtitleIndex } from './matcher.ts';
export { createClock } from './clock.ts';
export type { AnchorOutcome, SyncClock } from './clock.ts';
