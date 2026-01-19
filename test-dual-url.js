/**
 * Test Dual-URL System
 *
 * This script tests the dual-URL feature where we have:
 * - One URL for program requirements/details
 * - One URL for cost/tuition information
 */

require('dotenv').config();

async function testDualURL() {
  console.log('\n🔬 Testing Dual-URL System\n');
  console.log('='.repeat(70));

  // Check if OpenAI API key is available
  const hasApiKey = !!process.env.OPENAI_API_KEY;
  console.log(`OpenAI API Key: ${hasApiKey ? '✅ Found' : '❌ Not found'}`);

  if (!hasApiKey) {
    console.log('\n⚠️  Warning: No OpenAI API key found.');
    console.log('   The system will use regex extraction (less accurate).');
    console.log('   For best results with dual-URL mode, add OPENAI_API_KEY to .env\n');
  }

  console.log('='.repeat(70));

  // Test University of Chicago with dual-URL
  console.log('\n📚 Testing University of Chicago (Dual-URL Mode)');
  console.log('   Program URL: harris.uchicago.edu/academics/degrees/masters-public-policy-mpp');
  console.log('   Cost URL: bursar.uchicago.edu/tuition-and-fees/.../harris-school');
  console.log('\nThis tests fetching from TWO separate pages:\n');

  try {
    // Import the scraper (note: this requires the module to be compiled)
    const { scrapeAllPrograms } = await import('./lib/webScraper.ts');

    console.log('🚀 Starting scrape process...\n');
    const result = await scrapeAllPrograms();

    console.log('\n' + '='.repeat(70));
    console.log('📊 RESULTS');
    console.log('='.repeat(70));

    result.rows.forEach((row, index) => {
      console.log(`\n${index + 1}. ${row.institutionName}`);
      console.log('   Program:', row.programName);
      console.log('   Mode:', row.sourceUrl.includes('bursar') ? 'Dual-URL' : 'Single-URL');
      console.log('   ---');
      console.log('   Degree Type:', row.degreeType || '❌ Not found');
      console.log('   Duration:', row.programDuration || '❌ Not found');
      console.log('   Cost per Credit:', row.costPerCreditHour || '❌ Not found');
      console.log('   Total Tuition:', row.totalTuition || '❌ Not found');
      console.log('   Delivery Mode:', row.deliveryMode || '❌ Not found');
      console.log('   Curriculum:', row.curriculumHighlights ?
        row.curriculumHighlights.substring(0, 60) + '...' :
        '❌ Not found');
    });

    // Analyze University of Chicago specifically
    const uchicago = result.rows.find(r => r.institutionName === 'University of Chicago');

    console.log('\n' + '='.repeat(70));
    console.log('🎯 University of Chicago Analysis (Dual-URL Test)');
    console.log('='.repeat(70));

    if (uchicago) {
      const fields = [
        uchicago.degreeType,
        uchicago.programDuration,
        uchicago.costPerCreditHour,
        uchicago.totalTuition,
        uchicago.deliveryMode,
        uchicago.curriculumHighlights
      ];
      const fieldsFound = fields.filter(Boolean).length;
      const successRate = (fieldsFound / 6 * 100).toFixed(1);

      console.log(`\nExtraction Success Rate: ${fieldsFound}/6 fields (${successRate}%)`);

      if (uchicago.totalTuition || uchicago.costPerCreditHour) {
        console.log('\n✅ SUCCESS: Cost data extracted from separate cost URL!');
      } else {
        console.log('\n⚠️  WARNING: No cost data found. Check if:');
        console.log('   - Cost URL is correct');
        console.log('   - Cost page loads properly');
        console.log('   - OpenAI API key is configured (for better extraction)');
      }

      if (uchicago.degreeType || uchicago.curriculumHighlights) {
        console.log('✅ SUCCESS: Program data extracted from program URL!');
      }
    } else {
      console.log('\n❌ ERROR: University of Chicago not found in results');
    }

    console.log('\n' + '='.repeat(70));
    console.log('🎉 Test Complete!');
    console.log('='.repeat(70));

  } catch (error) {
    console.error('\n❌ Test Failed:', error.message);
    console.error('\nFull error:', error);
  }
}

// Run the test
testDualURL().catch(console.error);
