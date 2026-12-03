import { MAX_PROOF_SIZE, PROOF_CONTENT_TYPES, PROOF_KEY_BYTES, PROOF_UPLOAD_PREFIX } from './constants';

/**
 * Whether the request carries the upload token. Both values are hashed first so they have the same length, and compared
 * without stopping at the first difference, so the time the answer takes does not say how much of the token was right.
 */
export async function isAuthorizedUpload(authorization: string | null, token: string): Promise<boolean> {
	const prefix = 'Bearer ';
	if (authorization === null || !authorization.startsWith(prefix)) return false;

	const encoder = new TextEncoder();
	const [given, expected] = await Promise.all([
		crypto.subtle.digest('SHA-256', encoder.encode(authorization.slice(prefix.length))),
		crypto.subtle.digest('SHA-256', encoder.encode(token)),
	]);

	// The two digests are as long as each other, and every byte is read whatever the first difference is
	const left = new Uint8Array(given);
	const right = new Uint8Array(expected);
	let difference = 0;
	for (const [index, byte] of left.entries()) difference |= byte ^ (right[index] ?? 0);
	return difference === 0;
}

/**
 * Reads the type of a proof from `Content-Type`, without its parameters.
 *
 * @returns The extension the type is stored with, `undefined` when it is not one a proof can be.
 */
export function getProofExtension(contentTypeHeader: string | null): { contentType: string; extension: string } | undefined {
	const contentType = contentTypeHeader?.split(';')[0]?.trim().toLowerCase() ?? '';
	const extension = PROOF_CONTENT_TYPES.get(contentType);
	return extension === undefined ? undefined : { contentType, extension };
}

/**
 * Reads `Content-Length` as the size of a proof.
 *
 * @returns The size, `null` when the header is missing or is not a whole number of bytes.
 */
export function parseContentLength(header: string | null): number | null {
	if (header === null || !/^\d+$/.test(header)) return null;
	const size = Number(header);
	return Number.isSafeInteger(size) ? size : null;
}

export function isAllowedProofSize(size: number): boolean {
	return size > 0 && size <= MAX_PROOF_SIZE;
}

/**
 * The key of a new proof, `proofs/<32 hex characters>.<extension>`. It is random, so nobody can find a proof without
 * the link, and no upload can replace another.
 */
export function createProofKey(extension: string): string {
	const bytes = crypto.getRandomValues(new Uint8Array(PROOF_KEY_BYTES));
	const id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
	return `${PROOF_UPLOAD_PREFIX}/${id}.${extension}`;
}
