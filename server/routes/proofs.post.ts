import { blob } from '@vite-hub/blob';
import { useLogger } from 'evlog/nitro/v3';
import { defineHandler } from 'nitro';

import { getCloudflareEnv } from '../utils/cloudflare';
import { MIN_UPLOAD_TOKEN_LENGTH } from '../utils/constants';
import { createErrorResponse } from '../utils/errors';
import type { ProofUploadResponse } from '../utils/types';
import { createProofKey, getProofExtension, isAllowedProofSize, isAuthorizedUpload, parseContentLength } from '../utils/upload';

/**
 * `POST /proofs`: stores an image or a video the bot sends as the proof of a moderation case and answers where it is.
 * The body is the file itself, `Authorization: Bearer <UPLOAD_TOKEN>` says who sends it.
 */
export default defineHandler(async (event) => {
	const log = useLogger(event);
	const env = getCloudflareEnv(event);

	// Without the secret there is nothing to compare with, so uploads are off rather than open. A short one is as good as none:
	// the rate limit is per IP, so it would not stop guesses from many addresses
	if (!env.UPLOAD_TOKEN || env.UPLOAD_TOKEN.length < MIN_UPLOAD_TOKEN_LENGTH) {
		if (env.UPLOAD_TOKEN) log.warn(`UPLOAD_TOKEN is shorter than ${MIN_UPLOAD_TOKEN_LENGTH} characters, so uploads are off`);
		return createErrorResponse('UPLOAD_DISABLED', 'Uploads are not enabled', 503);
	}

	if (!(await isAuthorizedUpload(event.req.headers.get('authorization'), env.UPLOAD_TOKEN))) {
		return createErrorResponse('UNAUTHORIZED', 'A valid upload token is required', 401);
	}

	const type = getProofExtension(event.req.headers.get('content-type'));
	if (type === undefined) {
		return createErrorResponse('UNSUPPORTED_MEDIA_TYPE', 'Only images and videos can be uploaded', 415);
	}

	const declaredSize = parseContentLength(event.req.headers.get('content-length'));
	if (declaredSize === null) {
		return createErrorResponse('LENGTH_REQUIRED', 'Content-Length is required', 411);
	}
	if (!isAllowedProofSize(declaredSize)) {
		return createErrorResponse('PAYLOAD_TOO_LARGE', 'The file is empty or larger than 10 MiB', 413);
	}

	try {
		const body = await event.req.arrayBuffer();
		// The header is the sender's word: what was read is what is stored
		if (!isAllowedProofSize(body.byteLength)) {
			return createErrorResponse('PAYLOAD_TOO_LARGE', 'The file is empty or larger than 10 MiB', 413);
		}

		const key = createProofKey(type.extension);
		log.set({ upload: { key, contentType: type.contentType, size: body.byteLength } });

		const [error] = await blob.put(key, body, { contentType: type.contentType });
		if (error) throw error;

		const response: ProofUploadResponse = {
			key,
			url: `${new URL(event.req.url).origin}/${key}`,
			contentType: type.contentType,
			size: body.byteLength,
		};
		return new Response(JSON.stringify(response), {
			status: 201,
			headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
		});
	} catch (error) {
		log.error(error as Error, { step: 'uploadProof' });
		return createErrorResponse('UPLOAD_ERROR', 'The file could not be stored', 500);
	}
});
