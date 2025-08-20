/**
 * KV CRUD API with Metadata Support
 * 
 * This Worker provides full CRUD operations for Cloudflare KV with metadata support.
 * It demonstrates the proper way to store and retrieve metadata with KV pairs.
 */

interface KVItem {
	key: string;
	value: any;
	metadata?: Record<string, any>;
	expiration?: number;
	expirationTtl?: number;
}

interface APIResponse {
	success: boolean;
	data?: any;
	error?: string;
	metadata?: any;
}

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const url = new URL(request.url);
		const method = request.method;
		const path = url.pathname;

		// CORS headers
		const corsHeaders = {
			'Access-Control-Allow-Origin': '*',
			'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
			'Access-Control-Allow-Headers': 'Content-Type',
		};

		// Handle preflight requests
		if (method === 'OPTIONS') {
			return new Response(null, { status: 204, headers: corsHeaders });
		}

		try {
			// Routes
			if (path === '/') {
				return handleRoot();
			}

			if (path.startsWith('/kv/')) {
				const key = path.slice(4); // Remove '/kv/' prefix
				
				switch (method) {
					case 'GET':
						return handleGet(env.KV_STORE, key, url.searchParams);
					case 'POST':
					case 'PUT':
						return handleSet(env.KV_STORE, key, request);
					case 'DELETE':
						return handleDelete(env.KV_STORE, key);
					default:
						return createErrorResponse('Method not allowed', 405);
				}
			}

			if (path === '/kv') {
				switch (method) {
					case 'GET':
						return handleList(env.KV_STORE, url.searchParams);
					case 'POST':
						return handleBulkSet(env.KV_STORE, request);
					case 'DELETE':
						return handleBulkDelete(env.KV_STORE, request);
					default:
						return createErrorResponse('Method not allowed', 405);
				}
			}

			return createErrorResponse('Not found', 404);

		} catch (error: any) {
			console.error('Handler error:', error);
			return createErrorResponse(`Internal server error: ${error.message}`, 500);
		}

		function handleRoot(): Response {
			const help = {
				title: 'KV CRUD API with Metadata Support',
				namespace: 'b576c83ee0e94755ac2373722f32c7dd',
				endpoints: {
					'GET /': 'This help message',
					'GET /kv': 'List all keys (with pagination)',
					'GET /kv/{key}': 'Get value by key',
					'GET /kv/{key}?withMetadata=true': 'Get value with metadata',
					'POST /kv/{key}': 'Set value with optional metadata',
					'PUT /kv/{key}': 'Set value with optional metadata',
					'DELETE /kv/{key}': 'Delete key',
					'POST /kv': 'Bulk set multiple key-value pairs',
					'DELETE /kv': 'Bulk delete multiple keys'
				},
				examples: {
					set_with_metadata: {
						url: 'POST /kv/my-key',
						body: {
							value: 'Hello World',
							metadata: {
								author: 'test-user',
								created: new Date().toISOString(),
								tags: ['test', 'demo']
							},
							expirationTtl: 3600
						}
					},
					get_with_metadata: {
						url: 'GET /kv/my-key?withMetadata=true'
					},
					bulk_set: {
						url: 'POST /kv',
						body: {
							items: [
								{
									key: 'key1',
									value: 'value1',
									metadata: { type: 'string' }
								},
								{
									key: 'key2', 
									value: { data: 'json' },
									metadata: { type: 'json' }
								}
							]
						}
					}
				}
			};
			
			return createSuccessResponse(help);
		}

		async function handleGet(kv: KVNamespace, key: string, params: URLSearchParams): Promise<Response> {
			if (!key) {
				return createErrorResponse('Key is required', 400);
			}

			const withMetadata = params.get('withMetadata') === 'true';
			const type = params.get('type') || 'text';

			try {
				if (withMetadata) {
					// Use getWithMetadata to get both value and metadata
					const result = await kv.getWithMetadata(key, type === 'json' ? 'json' : 'text');
					
					if (result.value === null) {
						return createErrorResponse('Key not found', 404);
					}

					return createSuccessResponse({
						key,
						value: result.value,
						metadata: result.metadata || null
					});
				} else {
					const value = await kv.get(key, type === 'json' ? 'json' : 'text');
					
					if (value === null) {
						return createErrorResponse('Key not found', 404);
					}

					return createSuccessResponse({
						key,
						value
					});
				}
			} catch (error: any) {
				return createErrorResponse(`Failed to get key: ${error.message}`, 500);
			}
		}

		async function handleSet(kv: KVNamespace, key: string, request: Request): Promise<Response> {
			if (!key) {
				return createErrorResponse('Key is required', 400);
			}

			try {
				const body = await request.json() as KVItem;
				const { value, metadata, expiration, expirationTtl } = body;

				if (value === undefined) {
					return createErrorResponse('Value is required', 400);
				}

				const options: KVNamespacePutOptions = {};
				
				if (metadata && Object.keys(metadata).length > 0) {
					options.metadata = metadata;
				}
				
				if (expiration) {
					options.expiration = expiration;
				}
				
				if (expirationTtl) {
					options.expirationTtl = expirationTtl;
				}

				// Store the value with metadata
				await kv.put(key, typeof value === 'string' ? value : JSON.stringify(value), options);

				return createSuccessResponse({
					key,
					message: 'Value stored successfully',
					stored_metadata: metadata || null,
					options_used: options
				}, 201);
			} catch (error: any) {
				return createErrorResponse(`Failed to set key: ${error.message}`, 500);
			}
		}

		async function handleDelete(kv: KVNamespace, key: string): Promise<Response> {
			if (!key) {
				return createErrorResponse('Key is required', 400);
			}

			try {
				await kv.delete(key);
				return createSuccessResponse({
					key,
					message: 'Key deleted successfully'
				});
			} catch (error: any) {
				return createErrorResponse(`Failed to delete key: ${error.message}`, 500);
			}
		}

		async function handleList(kv: KVNamespace, params: URLSearchParams): Promise<Response> {
			try {
				const prefix = params.get('prefix') || undefined;
				const limit = Math.min(parseInt(params.get('limit') || '100'), 1000);
				const cursor = params.get('cursor') || undefined;

				const result = await kv.list({ prefix, limit, cursor });

				return createSuccessResponse({
					keys: result.keys,
					list_complete: result.list_complete,
					cursor: result.cursor || null,
					total_keys: result.keys.length
				});
			} catch (error: any) {
				return createErrorResponse(`Failed to list keys: ${error.message}`, 500);
			}
		}

		async function handleBulkSet(kv: KVNamespace, request: Request): Promise<Response> {
			try {
				const body = await request.json() as { items: KVItem[] };
				
				if (!body.items || !Array.isArray(body.items)) {
					return createErrorResponse('Items array is required', 400);
				}

				const results = [];
				
				for (const item of body.items) {
					try {
						const { key, value, metadata, expiration, expirationTtl } = item;
						
						if (!key || value === undefined) {
							results.push({
								key: key || 'unknown',
								success: false,
								error: 'Key and value are required'
							});
							continue;
						}

						const options: KVNamespacePutOptions = {};
						
						if (metadata && Object.keys(metadata).length > 0) {
							options.metadata = metadata;
						}
						
						if (expiration) {
							options.expiration = expiration;
						}
						
						if (expirationTtl) {
							options.expirationTtl = expirationTtl;
						}

						await kv.put(key, typeof value === 'string' ? value : JSON.stringify(value), options);
						
						results.push({
							key,
							success: true,
							stored_metadata: metadata || null
						});
					} catch (error: any) {
						results.push({
							key: item.key || 'unknown',
							success: false,
							error: error.message
						});
					}
				}

				return createSuccessResponse({
					message: 'Bulk operation completed',
					results,
					total: results.length,
					successful: results.filter(r => r.success).length,
					failed: results.filter(r => !r.success).length
				});
			} catch (error: any) {
				return createErrorResponse(`Failed to bulk set: ${error.message}`, 500);
			}
		}

		async function handleBulkDelete(kv: KVNamespace, request: Request): Promise<Response> {
			try {
				const body = await request.json() as { keys: string[] };
				
				if (!body.keys || !Array.isArray(body.keys)) {
					return createErrorResponse('Keys array is required', 400);
				}

				const results = [];
				
				for (const key of body.keys) {
					try {
						await kv.delete(key);
						results.push({
							key,
							success: true
						});
					} catch (error: any) {
						results.push({
							key,
							success: false,
							error: error.message
						});
					}
				}

				return createSuccessResponse({
					message: 'Bulk delete completed',
					results,
					total: results.length,
					successful: results.filter(r => r.success).length,
					failed: results.filter(r => !r.success).length
				});
			} catch (error: any) {
				return createErrorResponse(`Failed to bulk delete: ${error.message}`, 500);
			}
		}

		function createSuccessResponse(data: any, status: number = 200): Response {
			return new Response(JSON.stringify({
				success: true,
				data
			}, null, 2), {
				status,
				headers: {
					'Content-Type': 'application/json',
					...corsHeaders
				}
			});
		}

		function createErrorResponse(error: string, status: number = 400): Response {
			return new Response(JSON.stringify({
				success: false,
				error
			}, null, 2), {
				status,
				headers: {
					'Content-Type': 'application/json',
					...corsHeaders
				}
			});
		}
	},
} satisfies ExportedHandler<Env>;
