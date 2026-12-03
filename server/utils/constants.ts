import type { CfImageFit, CfImageFormat, CfImageTransformOptions } from './types';

export const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'tiff', 'avif']);
export const ALLOWED_FIT_MODES = new Set<CfImageFit>(['scale-down', 'contain', 'cover', 'crop', 'pad']);
export const ALLOWED_FORMATS = new Set<CfImageFormat>(['webp', 'avif', 'jpeg', 'png']);
export const IMMUTABLE_CACHE_TTL = 31536000; // 1 year (in seconds)

export const MAX_IMAGE_DIMENSION = 4096;
export const MIN_IMAGE_DIMENSION = 1;
export const MAX_QUALITY = 100;
export const MIN_QUALITY = 1;

export const DEFAULT_TRANSFORM_OPTIONS: Readonly<Partial<CfImageTransformOptions>> = {
	quality: 85,
};

/** Where uploaded proofs live in the bucket. Their keys are random, so a link is only known to who was given it. */
export const PROOF_UPLOAD_PREFIX = 'proofs';
export const PROOF_CACHE_TTL = 86400; // 1 day (in seconds): a deleted proof must stop being served soon after the lifecycle rule removes it
export const MIN_UPLOAD_TOKEN_LENGTH = 32; // the rate limit is per IP, so only a token nobody can guess keeps the route closed to a botnet
export const MAX_PROOF_SIZE = 10 * 1024 * 1024; // 10 MiB: what a bot uploads to a Discord server with no boost
export const PROOF_KEY_BYTES = 16; // 128 bits of randomness in the key
export const PROOF_CONTENT_TYPES: ReadonlyMap<string, string> = new Map([
	['image/png', 'png'],
	['image/jpeg', 'jpg'],
	['image/gif', 'gif'],
	['image/webp', 'webp'],
	['image/avif', 'avif'],
	['video/mp4', 'mp4'],
	['video/webm', 'webm'],
	['video/quicktime', 'mov'],
]);
