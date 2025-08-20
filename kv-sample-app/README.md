# KV CRUD API with Metadata Support

This Cloudflare Workers project provides a full CRUD API for the KV namespace `b576c83ee0e94755ac2373722f32c7dd` with proper metadata support.

## Features

- ✅ **Create/Update** values with metadata
- ✅ **Read** values with or without metadata
- ✅ **Delete** individual keys
- ✅ **List** all keys with pagination
- ✅ **Bulk operations** for multiple key-value pairs
- ✅ **Metadata retrieval** using `kv.getWithMetadata()`
- ✅ **Expiration support** (TTL and absolute expiration)

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Development:**
   ```bash
   npm run dev
   ```

3. **Deploy:**
   ```bash
   npm run deploy
   ```

## API Endpoints

### GET /
Returns API documentation and examples.

### GET /kv/{key}
Get a value by key.

**Query Parameters:**
- `withMetadata=true` - Include metadata in response
- `type=json|text` - Response type (default: text)

**Example:**
```bash
curl "https://your-worker.your-subdomain.workers.dev/kv/my-key?withMetadata=true"
```

### POST/PUT /kv/{key}
Store a value with optional metadata.

**Request Body:**
```json
{
  "value": "Hello World",
  "metadata": {
    "author": "test-user",
    "created": "2025-08-19T14:00:00Z",
    "tags": ["test", "demo"]
  },
  "expirationTtl": 3600
}
```

**Example:**
```bash
curl -X POST "https://your-worker.your-subdomain.workers.dev/kv/my-key" \
  -H "Content-Type: application/json" \
  -d '{
    "value": "Hello World",
    "metadata": {
      "author": "test-user",
      "created": "2025-08-19T14:00:00Z"
    }
  }'
```

### DELETE /kv/{key}
Delete a key.

**Example:**
```bash
curl -X DELETE "https://your-worker.your-subdomain.workers.dev/kv/my-key"
```

### GET /kv
List all keys with pagination.

**Query Parameters:**
- `prefix` - Filter by key prefix
- `limit` - Maximum keys to return (default: 100, max: 1000)
- `cursor` - Pagination cursor

**Example:**
```bash
curl "https://your-worker.your-subdomain.workers.dev/kv?prefix=test-&limit=50"
```

### POST /kv
Bulk set multiple key-value pairs.

**Request Body:**
```json
{
  "items": [
    {
      "key": "key1",
      "value": "value1",
      "metadata": {"type": "string"}
    },
    {
      "key": "key2",
      "value": {"data": "json"},
      "metadata": {"type": "json"}
    }
  ]
}
```

### DELETE /kv
Bulk delete multiple keys.

**Request Body:**
```json
{
  "keys": ["key1", "key2", "key3"]
}
```

## Testing Metadata Functionality

The key difference between this Workers implementation and the SDK we tested earlier is that **Workers KV properly supports metadata**.

### Test 1: Store with Metadata
```bash
curl -X POST "https://your-worker.workers.dev/kv/test-metadata" \
  -H "Content-Type: application/json" \
  -d '{
    "value": "test value with metadata",
    "metadata": {
      "author": "test-user",
      "created": "2025-08-19T14:00:00Z",
      "tags": ["test", "metadata"]
    }
  }'
```

### Test 2: Retrieve with Metadata
```bash
curl "https://your-worker.workers.dev/kv/test-metadata?withMetadata=true"
```

**Expected Response:**
```json
{
  "success": true,
  "data": {
    "key": "test-metadata",
    "value": "test value with metadata",
    "metadata": {
      "author": "test-user", 
      "created": "2025-08-19T14:00:00Z",
      "tags": ["test", "metadata"]
    }
  }
}
```

### Test 3: Retrieve without Metadata
```bash
curl "https://your-worker.workers.dev/kv/test-metadata"
```

**Expected Response:**
```json
{
  "success": true,
  "data": {
    "key": "test-metadata",
    "value": "test value with metadata"
  }
}
```

## Key Differences from SDK

1. **Workers KV `kv.getWithMetadata()`** properly returns metadata
2. **Workers runtime** has full metadata support
3. **No wrapping issues** - metadata is stored separately from the value
4. **Proper metadata retrieval** - you get exactly what you stored

## Configuration

- **Namespace ID:** `b576c83ee0e94755ac2373722f32c7dd`
- **Binding:** `KV_STORE`
- **CORS:** Enabled for all origins (adjust for production)

## Development Commands

```bash
npm run dev          # Start development server
npm run deploy       # Deploy to Cloudflare
npm run cf-typegen   # Regenerate types
npm test             # Run tests
```

This Workers app will demonstrate that metadata functionality works correctly in the Workers runtime, unlike the broken SDK behavior we discovered in our earlier testing.