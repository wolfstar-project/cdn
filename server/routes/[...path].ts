import { useLogger } from 'evlog/nitro/v3';
import { defineHandler } from 'nitro';

import { fetchObject, parseTransformations } from '../utils/blob';
import { getCloudflareEnv } from '../utils/cloudflare';
import { PROOF_CACHE_TTL, PROOF_UPLOAD_PREFIX } from '../utils/constants';
import { createErrorResponse } from '../utils/errors';

export default defineHandler(async (event) => {
	const log = useLogger(event);
	const method = event.req.method;

	if (method !== 'GET' && method !== 'HEAD') {
		return createErrorResponse('METHOD_NOT_ALLOWED', 'Only GET and HEAD methods are supported', 405);
	}

	try {
		const env = getCloudflareEnv(event);
		const { pathname, searchParams } = new URL(event.req.url);
		const isHeadRequest = method === 'HEAD';
		const rangeHeader = event.req.headers.get('range') ?? undefined;

		const transformOptions = parseTransformations(pathname, searchParams);
		const objectKey = pathname.startsWith('/') ? pathname.slice(1) : pathname;

		log.set({
			blob: { key: objectKey, transform: transformOptions !== null, range: !!rangeHeader },
		});

		if (transformOptions && rangeHeader) {
			return createErrorResponse('RANGE_NOT_SUPPORTED', 'Range requests are not supported for image transformations', 400);
		}

		const response = await fetchObject(pathname, transformOptions, env.R2_WORKER_URL, isHeadRequest, rangeHeader);

		if (!response.ok) {
			log.set({ blob: { error: true, status: response.status } });
		}

		if (objectKey.startsWith(`${PROOF_UPLOAD_PREFIX}/`)) {
			// A proof is for who got its link, not for a search engine
			response.headers.set('X-Robots-Tag', 'noindex, nofollow');
			// Deleting the R2 object does not purge caches.default, so the edge copy must expire on its own soon after the lifecycle rule runs
			if (response.ok) response.headers.set('Cache-Control', `public, max-age=${PROOF_CACHE_TTL}`);
		}

		return response;
	} catch (error) {
		log.error(error as Error, { step: 'fetchObject' });
		return createErrorResponse('REQUEST_ERROR', 'An unexpected error occurred', 500);
	}
});
