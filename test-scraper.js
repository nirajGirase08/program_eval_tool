/**
 * Web Scraping Debug Test Script
 * Tests scraping for the first 2 universities in urlMapping.json
 */

const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');

async function testBasicFetch(url, institutionName) {
  console.log(`\n${'='.repeat(80)}`);
  console.log(`🎯 Testing: ${institutionName}`);
  console.log(`🔗 URL: ${url}`);
  console.log(`${'='.repeat(80)}\n`);

  try {
    console.log('[1] Attempting fetch...');
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });

    console.log(`✅ Status: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      console.log(`❌ Failed with status ${response.status}`);
      return null;
    }

    console.log('[2] Reading HTML content...');
    const html = await response.text();
    console.log(`✅ HTML length: ${html.length} characters`);

    console.log('[3] Parsing with Cheerio...');
    const $ = cheerio.load(html);
    const bodyText = $('body').text().toLowerCase();
    console.log(`✅ Body text length: ${bodyText.length} characters`);

    // Debug: Show a sample of the text
    console.log(`\n📄 First 500 chars of body text:\n${bodyText.substring(0, 500)}...\n`);

    // Test extraction patterns
    console.log('[4] Testing extraction patterns...\n');

    // Degree Type
    const degreeRegex = /(M\.?A\.?|M\.?S\.?|M\.?Ed\.?|M\.?S\.?Ed\.?|Ed\.?M\.?|Master(?:'s)?(?:\s+of\s+(?:Arts|Science|Education))?|Ed\.?D\.?|Ph\.?D\.?|Doctorate)/gi;
    const degreeMatches = bodyText.match(degreeRegex);
    console.log(`   Degree Type matches: ${degreeMatches ? degreeMatches.slice(0, 5).join(', ') : 'NONE'}`);

    // Tuition
    const tuitionRegex = /\$[\d,]+(?:\.\d{2})?/g;
    const tuitionMatches = html.match(tuitionRegex);
    console.log(`   Tuition matches: ${tuitionMatches ? tuitionMatches.slice(0, 10).join(', ') : 'NONE'}`);

    // Duration
    const durationRegex = /(\d+(?:\.\d+)?)\s*(?:year|month|semester|credit|unit|hour)s?/gi;
    const durationMatches = bodyText.match(durationRegex);
    console.log(`   Duration matches: ${durationMatches ? durationMatches.slice(0, 5).join(', ') : 'NONE'}`);

    // Delivery Mode
    const deliveryRegex = /\b(online|hybrid|blended|on[-\s]?campus|in[-\s]?person|residential|distance|remote)\b/gi;
    const deliveryMatches = bodyText.match(deliveryRegex);
    console.log(`   Delivery mode matches: ${deliveryMatches ? deliveryMatches.slice(0, 5).join(', ') : 'NONE'}`);

    // Look for specific keywords
    console.log('\n[5] Keyword search:');
    console.log(`   Contains "tuition": ${bodyText.includes('tuition')}`);
    console.log(`   Contains "credit": ${bodyText.includes('credit')}`);
    console.log(`   Contains "master": ${bodyText.includes('master')}`);
    console.log(`   Contains "program": ${bodyText.includes('program')}`);
    console.log(`   Contains "degree": ${bodyText.includes('degree')}`);

    // Try to find specific elements
    console.log('\n[6] Testing CSS selectors:');
    const selectors = [
      'h1', 'h2', '.tuition', '.cost', '.price',
      '[class*="tuition"]', '[class*="cost"]', '[class*="price"]',
      '[class*="curriculum"]', '[class*="program"]'
    ];

    for (const selector of selectors) {
      const elements = $(selector);
      if (elements.length > 0) {
        console.log(`   "${selector}": ${elements.length} elements found`);
        const firstText = elements.first().text().trim().substring(0, 100);
        if (firstText) {
          console.log(`      First: "${firstText}..."`);
        }
      }
    }

    return {
      success: true,
      htmlLength: html.length,
      bodyTextLength: bodyText.length,
      degreeMatches: degreeMatches?.length || 0,
      tuitionMatches: tuitionMatches?.length || 0,
      durationMatches: durationMatches?.length || 0,
      deliveryMatches: deliveryMatches?.length || 0
    };

  } catch (error) {
    console.log(`❌ ERROR: ${error.message}`);
    console.log(error.stack);
    return null;
  }
}

async function main() {
  console.log('\n🔍 WEB SCRAPING DEBUG TEST\n');

  // Load URL mappings
  const mappingPath = path.join(__dirname, 'lib', 'urlMapping.json');
  console.log(`📂 Loading mappings from: ${mappingPath}`);

  const mappings = JSON.parse(fs.readFileSync(mappingPath, 'utf-8'));
  console.log(`✅ Loaded ${mappings.length} URL mappings\n`);

  // Test first 2 universities
  const testCount = Math.min(2, mappings.length);
  console.log(`🎯 Testing first ${testCount} universities...\n`);

  const results = [];
  for (let i = 0; i < testCount; i++) {
    const mapping = mappings[i];
    if (mapping.url) {
      const result = await testBasicFetch(mapping.url, mapping.institution);
      results.push({
        institution: mapping.institution,
        programName: mapping.programName,
        url: mapping.url,
        result
      });

      // Wait between requests
      if (i < testCount - 1) {
        console.log('\n⏳ Waiting 2 seconds before next test...\n');
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    } else {
      console.log(`⚠️  Skipping ${mapping.institution} - no URL`);
    }
  }

  // Summary
  console.log(`\n${'='.repeat(80)}`);
  console.log('📊 SUMMARY');
  console.log(`${'='.repeat(80)}\n`);

  results.forEach((r, i) => {
    console.log(`${i + 1}. ${r.institution}`);
    console.log(`   Program: ${r.programName}`);
    console.log(`   URL: ${r.url}`);
    console.log(`   Status: ${r.result ? '✅ Success' : '❌ Failed'}`);
    if (r.result) {
      console.log(`   Data found: Degrees=${r.result.degreeMatches}, Tuition=${r.result.tuitionMatches}, Duration=${r.result.durationMatches}, Delivery=${r.result.deliveryMatches}`);
    }
    console.log('');
  });

  console.log('✅ Test complete!\n');
}

main().catch(console.error);
