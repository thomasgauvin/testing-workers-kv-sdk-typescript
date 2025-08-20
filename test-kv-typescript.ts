import 'dotenv/config';
import Cloudflare from 'cloudflare';

// Environment variables loaded from .env file
const API_TOKEN = process.env.CLOUDFLARE_API_TOKEN || 'your-api-token';
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || 'your-account-id';  
const NAMESPACE_ID = process.env.CLOUDFLARE_KV_NAMESPACE_ID || 'your-namespace-id';

const cf = new Cloudflare({
  apiToken: API_TOKEN,
});

interface TestResult {
  test: string;
  success: boolean;
  error?: string;
  response?: any;
}

async function testTypeScriptKVMetadata(): Promise<void> {
  console.log('Testing KV metadata behavior with TypeScript...\n');

  const results: TestResult[] = [];

  // Test 1: Check TypeScript types - what happens if we omit metadata?
  console.log('Test 1: TypeScript compilation without metadata');
  try {
    // This should compile fine if metadata is truly optional
    const result1 = await cf.kv.namespaces.values.update(
      NAMESPACE_ID,
      'ts-test-no-metadata',
      { 
        value: 'typescript-value-no-metadata',
        account_id: ACCOUNT_ID 
      }
    );
    
    results.push({
      test: 'No metadata (TypeScript)',
      success: true,
      response: result1
    });
    console.log('✓ TypeScript compiles and executes without metadata');
  } catch (error: any) {
    results.push({
      test: 'No metadata (TypeScript)',
      success: false,
      error: error.message
    });
    console.log('✗ Failed without metadata:', error.message);
  }

  // Test 2: Empty metadata object (the problematic case)  
  console.log('\nTest 2: TypeScript with empty metadata object');
  try {
    const result2 = await cf.kv.namespaces.values.update(
      NAMESPACE_ID,
      'ts-test-empty-metadata',
      { 
        value: 'typescript-value-empty-metadata',
        account_id: ACCOUNT_ID,
        metadata: {} // This should be allowed by TypeScript but may cause issues
      }
    );
    
    results.push({
      test: 'Empty metadata (TypeScript)',
      success: true,
      response: result2
    });
    console.log('✓ TypeScript compiles and executes with empty metadata');
  } catch (error: any) {
    results.push({
      test: 'Empty metadata (TypeScript)',
      success: false,
      error: error.message
    });
    console.log('✗ Failed with empty metadata:', error.message);
  }

  // Test 3: Proper metadata
  console.log('\nTest 3: TypeScript with proper metadata');
  try {
    const result3 = await cf.kv.namespaces.values.update(
      NAMESPACE_ID,
      'ts-test-with-metadata',
      { 
        value: 'typescript-value-with-metadata',
        account_id: ACCOUNT_ID,
        metadata: { 
          contentType: 'text/plain',
          author: 'typescript-test',
          timestamp: new Date().toISOString()
        }
      }
    );
    
    results.push({
      test: 'With metadata (TypeScript)',
      success: true,
      response: result3
    });
    console.log('✓ TypeScript compiles and executes with proper metadata');
  } catch (error: any) {
    results.push({
      test: 'With metadata (TypeScript)',
      success: false,
      error: error.message
    });
    console.log('✗ Failed with proper metadata:', error.message);
  }

  // Test 4: Write Key Value Pair With Optional Metadata via REST API
  console.log('\nTest 4: Write via REST API with multipart/form-data metadata');
  try {
    const formData = new FormData();
    formData.append('value', 'rest-api-value-with-metadata');
    formData.append('metadata', JSON.stringify({
      contentType: 'text/plain',
      author: 'rest-api-test',
      timestamp: new Date().toISOString(),
      source: 'direct-rest-api'
    }));

    const restApiResponse = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/storage/kv/namespaces/${NAMESPACE_ID}/values/rest-api-test-metadata?expiration_ttl=3600`,
      {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${API_TOKEN}`
        },
        body: formData
      }
    );

    if (!restApiResponse.ok) {
      throw new Error(`REST API failed: ${restApiResponse.status} ${restApiResponse.statusText}`);
    }

    const restResult = await restApiResponse.json();
    
    results.push({
      test: 'REST API with metadata',
      success: true,
      response: restResult
    });
    console.log('✓ REST API write with metadata succeeded');
    console.log('  Response:', JSON.stringify(restResult, null, 2));
  } catch (error: any) {
    results.push({
      test: 'REST API with metadata',
      success: false,
      error: error.message
    });
    console.log('✗ REST API write failed:', error.message);
  }

  // Test 5: Check what gets stored by reading back
  console.log('\n--- Reading back TypeScript test values ---\n');
  
  const testKeys = [
    'ts-test-no-metadata',
    'ts-test-empty-metadata',
    'ts-test-with-metadata',
    'rest-api-test-metadata'
  ];

  for (const key of testKeys) {
    try {
      console.log(`\n📖 Reading ${key}...`);
      const response = await cf.kv.namespaces.values.get(
        NAMESPACE_ID,
        key,
        { account_id: ACCOUNT_ID }
      );
      
      // LOG ALL THE METADATA FROM THE RESPONSE
      console.log('🔍 RESPONSE METADATA LOGGING:');
      console.log('response.metadata:', (response as any).metadata);
      console.log('response type:', typeof response);
      
      // Check all response properties for metadata
      console.log('All response properties:');
      for (const prop in response) {
        if (prop.includes('metadata') || prop.includes('meta')) {
          console.log(`  ${prop}:`, (response as any)[prop]);
        }
      }
      
      // Parse the response properly
      const value = await response.text();
      
      console.log(`📄 Text content: "${value}"`);
      
      // Try to parse as JSON to see if it's wrapped
      try {
        const parsed = JSON.parse(value);
        console.log('🎯 PARSED AS JSON:', parsed);
        if (typeof parsed === 'object' && parsed !== null && 'value' in parsed && 'metadata' in parsed) {
          console.log('🚨 METADATA WRAPPING FOUND!');
          console.log('  Actual value:', parsed.value);
          console.log('  Metadata:', JSON.stringify(parsed.metadata));
        } else {
          console.log('✅ JSON stored as-is (no wrapping)');
        }
      } catch {
        console.log('✅ Plain string (not JSON)');
      }
      
    } catch (error: any) {
      console.log(`❌ ${key}: Error - ${error.message}`);
    }
  }

  // Summary
  console.log('--- Test Summary ---');
  results.forEach(result => {
    const status = result.success ? '✓' : '✗';
    console.log(`${status} ${result.test}: ${result.success ? 'Success' : result.error}`);
  });

  // Test bulk get with metadata
  console.log('\n--- BULK GET WITH METADATA TEST ---');
  
  try {
    console.log('🎯 Testing bulk get with withMetadata: true');
    const bulkResult = await cf.kv.namespaces.bulkGet(NAMESPACE_ID, {
      account_id: ACCOUNT_ID,
      keys: ['ts-test-no-metadata', 'ts-test-empty-metadata', 'ts-test-with-metadata', 'rest-api-test-metadata'],
      withMetadata: true
    });
    
    console.log('🔍 BULK GET RESULT:', JSON.stringify(bulkResult, null, 2));
    
    if (bulkResult) {
      console.log('📋 Bulk result structure:');
      console.log('  Type:', typeof bulkResult);
      console.log('  Keys:', Object.keys(bulkResult));
      
      // Check different possible property names
      const results = (bulkResult as any).results || (bulkResult as any).result || (bulkResult as any).items || bulkResult;
      
      if (Array.isArray(results)) {
        console.log('📋 Processing array results:');
        results.forEach((item: any, index: number) => {
          console.log(`\nItem ${index + 1}:`);
          console.log('  Full item:', JSON.stringify(item, null, 2));
          console.log('  Key:', item.key);
          console.log('  Value:', item.value);
          console.log('  Metadata:', JSON.stringify(item.metadata));
          
          if (item.metadata && Object.keys(item.metadata).length > 0) {
            console.log('🎯 METADATA FOUND!', item.metadata);
          } else {
            console.log('❌ No metadata or empty metadata');
          }
        });
      } else {
        console.log('Results is not an array:', results);
      }
    }
  } catch (bulkError: any) {
    console.log('❌ Bulk get failed:', bulkError.message);
  }

  // Test dedicated metadata endpoint
  console.log('\n--- DEDICATED METADATA ENDPOINT TEST ---');
  
  const metadataTestKeys = ['ts-test-no-metadata', 'ts-test-empty-metadata', 'ts-test-with-metadata', 'rest-api-test-metadata'];
  
  for (const key of metadataTestKeys) {
    try {
      console.log(`\n🔍 Getting metadata for ${key}...`);
      const metadataResponse = await cf.kv.namespaces.metadata.get(NAMESPACE_ID, key, {
        account_id: ACCOUNT_ID
      });
      
      console.log('🎯 METADATA RESPONSE:', JSON.stringify(metadataResponse, null, 2));
      
      if (metadataResponse && Object.keys(metadataResponse).length > 0) {
        console.log('✅ METADATA FOUND!', metadataResponse);
      } else {
        console.log('❌ No metadata returned');
      }
      
    } catch (metadataError: any) {
      console.log(`❌ Metadata get failed for ${key}:`, metadataError.message);
    }
  }

  // Type checking demonstration
  console.log('\n--- TypeScript Type Analysis ---');
  console.log('The cloudflare library types for KV update parameters:');
  console.log('Checking if metadata is required in the value parameter types...');
}

// Environment check
if (!API_TOKEN || API_TOKEN === 'your-api-token') {
  console.log('Please set CLOUDFLARE_API_TOKEN environment variable');
  process.exit(1);
}

if (!ACCOUNT_ID || ACCOUNT_ID === 'your-account-id') {
  console.log('Please set CLOUDFLARE_ACCOUNT_ID environment variable');
  process.exit(1);
}

if (!NAMESPACE_ID || NAMESPACE_ID === 'your-namespace-id') {
  console.log('Please set CLOUDFLARE_KV_NAMESPACE_ID environment variable');
  process.exit(1);
}

testTypeScriptKVMetadata().catch(console.error);