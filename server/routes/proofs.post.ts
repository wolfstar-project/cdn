import { blob } from '@vite-hub/blob';
import { useLogger } from 'evlog/nitro/v3';
import { defineHandler } from 'nitro';

import { getCloudflareEnv } from '../utils/cloudflare';
import { MIN_UPLOAD_TOKEN_LENGTH } from '../utils/constants';
import { createErrorResponse } from '../utils/errors';
import type { ProofUploadResponse } from '../utils/types';
import { checkProofRequest, createProofKey, isAllowedProofSize, isUploadEnabled } from '../utils/upload';

export default defineHandler(async (event) => {
	const log = useLogger(event);
	const { UPLOAD_TOKEN: token } = getCloudflareEnv(event);

	if (!isUploadEnabled(token)) {
		if (token) log.warn(`UPLOAD_TOKEN is shorter than ${MIN_UPLOAD_TOKEN_LENGTH} characters, so uploads are off`);
		return createErrorResponse('UPLOAD_DISABLED', 'Uploads are not enabled', 503);
	}

	const type = await checkProofRequest(event.req.headers, token);
	if (type instanceof Response) return type;

	try {
		const body = await event.req.arrayBuffer();
		if (!isAllowedProofSize(body.byteLength)) {
			return createErrorResponse('PAYLOAD_TOO_LARGE', 'The file is empty or larger than 10 MiB', 413);
		}
		if (body.byteLength !== type.declaredSize) {
			return createErrorResponse('LENGTH_MISMATCH', 'The body is not as long as Content-Length says', 400);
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
