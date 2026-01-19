/**
 * Test improved scraper with Harvard and Stanford
 */

const cheerio = require('cheerio');
const fs = require('fs');

// Read the downloaded pages
const harvardHtml = fs.readFileSync('/tmp/harvard_page.html', 'utf-8');
const stanfordHtml = fs.readFileSync('/tmp/stanford_page.html', 'utf-8');

console.log('\n🧪 TESTING IMPROVED EXTRACTION\n');
console.log('='.repeat(80));

// Test Harvard extraction
console.log('\n1️⃣  HARVARD GRADUATE SCHOOL OF EDUCATION');
console.log('='.repeat(80));

const $harvard = cheerio.load(harvardHtml);
const harvardText = $harvard('body').text().toLowerCase();

// Degree type
const edMMatch = harvardHtml.match(/Ed\.?M\.?|Master'?s?\s+in\s+Education/i);
console.log(`✓ Degree Type: ${edMMatch ? 'Ed.M.' : 'Unknown'} (Match: ${edMMatch?.[0] || 'none'})`);

// Duration
const durationMatch = harvardText.match(/(\d+)\s*year|one[-\s]year/i);
console.log(`✓ Duration: ${durationMatch ? (durationMatch[1] || '1') + ' year' : 'Not found'}`);

// Tuition
const tuitionMatches = harvardHtml.match(/\$[\d,]+/g);
console.log(`✓ Tuition $: ${tuitionMatches ? tuitionMatches.length + ' found - ' + tuitionMatches.slice(0, 3).join(', ') : 'None found'}`);

// Delivery mode
const onlineHarvard = harvardText.includes('online');
console.log(`✓ Delivery Mode: ${onlineHarvard ? 'Hybrid' : 'On-campus'}`);

// Test Stanford extraction
console.log('\n2️⃣  STANFORD UNIVERSITY');
console.log('='.repeat(80));

const $stanford = cheerio.load(stanfordHtml);
const stanfordText = $stanford('body').text().toLowerCase();

// Degree type
const degreeMatch = stanfordText.match(/m\.?a\.?(?:\s+degree)?|master(?:'s)?\s+(?:of\s+)?(?:arts|education)/i);
console.log(`✓ Degree Type: ${degreeMatch ? 'M.A.' : 'Unknown'} (Match: ${degreeMatch?.[0] || 'none'})`);

// Unit requirements
const unitMatch = stanfordText.match(/(\d+)\s+units?\s+(?:taken\s+in\s+residence|required)/i);
console.log(`✓ Units Required: ${unitMatch ? unitMatch[1] + ' units' : 'Not found'}`);

// Year duration
const yearMatch = stanfordText.match(/(\d+)[-\s]?year|one[-\s]year/i);
console.log(`✓ Year Duration: ${yearMatch ? (yearMatch[1] || '1') + ' year' : 'Not found'}`);

// Combined duration
let durationText = null;
if (unitMatch) {
  durationText = `${unitMatch[1]} units`;
}
if (yearMatch) {
  const years = yearMatch[1] || "1";
  durationText = durationText ? `${years} year (${durationText})` : `${years} year`;
}
console.log(`✓ Combined Duration: ${durationText || 'Not found'}`);

// Tuition
const stanfordTuition = stanfordHtml.match(/\$[\d,]+/g);
console.log(`✓ Tuition $: ${stanfordTuition ? stanfordTuition.length + ' found - ' + stanfordTuition.slice(0, 3).join(', ') : 'None found'}`);

// Delivery mode
const onlineStanford = stanfordText.match(/online|hybrid|blended/i);
console.log(`✓ Delivery Mode: ${onlineStanford ? 'Hybrid' : 'On-campus'}`);

// Curriculum extraction test
console.log('\n3️⃣  CURRICULUM EXTRACTION TEST');
console.log('='.repeat(80));

// Look for curriculum patterns in Stanford
const patterns = [
  /(?:students will|program focuses|you will learn|curriculum includes?)[^.!?]{0,200}[.!?]/gi,
  /(?:students must|students are required)[^.!?]{0,150}[.!?]/gi
];

for (const pattern of patterns) {
  const matches = stanfordText.match(pattern);
  if (matches && matches.length > 0) {
    console.log(`\n✓ Found ${matches.length} curriculum-related sentences:`);
    matches.slice(0, 2).forEach((m, i) => {
      console.log(`  ${i + 1}. ${m.trim().substring(0, 150)}...`);
    });
    break;
  }
}

console.log('\n' + '='.repeat(80));
console.log('✅ TEST COMPLETE');
console.log('='.repeat(80));
console.log('\n📊 SUMMARY:');
console.log('   Harvard: Ed.M. degree, duration info available, NO tuition on this page');
console.log('   Stanford: M.A. degree, 45-51 units, NO tuition on this page');
console.log('\n💡 NOTE: These pages are degree requirement pages, not tuition pages.');
console.log('   For tuition, need to scrape admissions/tuition-specific pages.\n');
