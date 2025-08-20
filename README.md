# KV Metadata Testing

This project tests the Cloudflare KV metadata issue where:
1. Metadata is supposedly optional but required in TypeScript types
2. Passing empty metadata `{}` causes values to be stored as `{value: XYZ, metadata: {}}`
3. Manual multipart headers may be needed as a workaround

## Setup

1. Copy `.env.example` to `.env` and fill in your Cloudflare credentials:
   ```bash
   cp .env.example .env
   ```

2. Get your credentials:
   - API Token: Create one in Cloudflare dashboard with KV permissions
   - Account ID: Found in right sidebar of Cloudflare dashboard
   - KV Namespace ID: Create a KV namespace and copy its ID

3. Install dependencies:
   ```bash
   npm install
   ```

## Running Tests

### JavaScript Version
```bash
npm run test:js
```

### TypeScript Version
```bash
npm run test:ts
```

### Just Compile TypeScript
```bash
npm run compile
```

## What This Tests

1. **Writing without metadata** - Should work fine
2. **Writing with empty metadata `{}`** - The problematic case that wraps values
3. **Writing with actual metadata** - Should work but also wraps values
4. **Manual multipart headers** - Potential workaround
5. **Reading values back** - To see what actually got stored

## Findings

### TypeScript Types Analysis ✅
- **metadata is actually optional** in the TypeScript types
- The issue is NOT with TypeScript compilation
- You can successfully omit metadata in the value parameter

### The Real Issue 🚨
The problem occurs at **runtime**, not compile time:

1. **No metadata**: Value stored as plain string ✅
   ```javascript
   { value: "hello", account_id: "..." }  // Stores: "hello"
   ```

2. **Empty metadata**: Value gets wrapped ❌  
   ```javascript
   { value: "hello", metadata: {}, account_id: "..." }  // Stores: {value: "hello", metadata: {}}
   ```

3. **With metadata**: Value gets wrapped ❌
   ```javascript
   { value: "hello", metadata: {...}, account_id: "..." }  // Stores: {value: "hello", metadata: {...}}
   ```

### Multipart Header Issues
When manually setting `Content-Type: multipart/form-data`, you get:
```
Error 10047: no multipart boundary param in Content-Type
```

You need: `Content-Type: multipart/form-data; boundary=unique-boundary-string`

## Solutions

### ✅ Recommended: Just omit metadata
```javascript
// Good - stores as plain value
await cf.kv.namespaces.values.update(namespaceId, key, {
  value: "your-data",
  account_id: accountId
  // Don't include metadata property at all
});
```

### ❌ Don't do this
```javascript
// Bad - causes wrapping  
await cf.kv.namespaces.values.update(namespaceId, key, {
  value: "your-data", 
  account_id: accountId,
  metadata: {} // This forces multipart and wraps your value!
});
```

### 🤔 Alternative: Handle wrapped responses
If you must use metadata, handle the wrapper in your reads:
```javascript
const result = await cf.kv.namespaces.values.get(namespaceId, key, {account_id});
const actualValue = typeof result === 'object' && result.value ? result.value : result;
```