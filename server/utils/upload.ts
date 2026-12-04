import { MAX_PROOF_SIZE, MIN_UPLOAD_TOKEN_LENGTH, PROOF_CONTENT_TYPES, PROOF_KEY_BYTES, PROOF_UPLOAD_PREFIX } from './constants';
import { createErrorResponse } from './errors';

export async function isAuthorizedUpload(authorization: string | null, token: string): Promise<boolean> {
	const prefix = 'Bearer ';
	if (authorization === null || !authorization.startsWith(prefix)) return false;

	const encoder = new TextEncoder();
	const [given, expected] = await Promise.all([
		crypto.subtle.digest('SHA-256', encoder.encode(authorization.slice(prefix.length))),
		crypto.subtle.digest('SHA-256', encoder.encode(token)),
	]);

	// Workers has no crypto.subtle.timingSafeEqual in the dev emulation, so the digests are compared by hand
	const left = new Uint8Array(given);
	const right = new Uint8Array(expected);
	let difference = 0;
	for (const [index, byte] of left.entries()) difference |= byte ^ (right[index] ?? 0);
	return difference === 0;
}

export function getProofExtension(contentTypeHeader: string | null): ProofType | undefined {
	const contentType = contentTypeHeader?.split(';')[0]?.trim().toLowerCase() ?? '';
	const extension = PROOF_CONTENT_TYPES.get(contentType);
	return extension === undefined ? undefined : { contentType, extension };
}

export function parseContentLength(header: string | null): number | null {
	if (header === null || !/^\d+$/.test(header)) return null;
	const size = Number(header);
	return Number.isSafeInteger(size) ? size : null;
}

export function isAllowedProofSize(size: number): boolean {
	return size > 0 && size <= MAX_PROOF_SIZE;
}

export function createProofKey(extension: string): string {
	const bytes = crypto.getRandomValues(new Uint8Array(PROOF_KEY_BYTES));
	const id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
	return `${PROOF_UPLOAD_PREFIX}/${id}.${extension}`;
}

export type ProofType = { contentType: string; extension: string };
export type ProofRequest = ProofType & { declaredSize: number };

export function isUploadEnabled(token: string | undefined): token is string {
	return token !== undefined && token.length >= MIN_UPLOAD_TOKEN_LENGTH;
}

export async function checkProofRequest(headers: Headers, token: string): Promise<Response | ProofRequest> {
	if (!(await isAuthorizedUpload(headers.get('authorization'), token))) {
		return createErrorResponse('UNAUTHORIZED', 'A valid upload token is required', 401);
	}

	const type = getProofExtension(headers.get('content-type'));
	if (type === undefined) {
		return createErrorResponse('UNSUPPORTED_MEDIA_TYPE', 'Only images and videos can be uploaded', 415);
	}

	const declaredSize = parseContentLength(headers.get('content-length'));
	if (declaredSize === null) {
		return createErrorResponse('LENGTH_REQUIRED', 'Content-Length is required', 411);
	}
	if (!isAllowedProofSize(declaredSize)) {
		return createErrorResponse('PAYLOAD_TOO_LARGE', 'The file is empty or larger than 10 MiB', 413);
	}

	return { ...type, declaredSize };
}
