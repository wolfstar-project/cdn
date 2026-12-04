type CfImageFit = 'scale-down' | 'contain' | 'cover' | 'crop' | 'pad';
type CfImageFormat = 'webp' | 'avif' | 'jpeg' | 'png';

interface CfImageTransformOptions {
	width?: number;
	height?: number;
	quality?: number;
	fit?: CfImageFit;
	format?: CfImageFormat;
}

interface HealthResponse {
	status: string;
	timestamp: string;
	worker: string;
	region?: string;
}

interface ProofUploadResponse {
	key: string;
	url: string;
	contentType: string;
	size: number;
}

interface ErrorResponse {
	error: string;
	message: string;
	timestamp: string;
}

export type { CfImageTransformOptions, HealthResponse, ProofUploadResponse, ErrorResponse, CfImageFit, CfImageFormat };
