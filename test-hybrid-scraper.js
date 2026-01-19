/**
 * Test script for hybrid scraping system
 *
 * This demonstrates both extraction methods:
 * 1. With API key (LLM extraction)
 * 2. Without API key (regex fallback)
 */

const { scrapeSingleCompetitor } = require('./lib/webScraper.ts');

async function testHybridScraping() {
  console.log('\n🔬 Testing Hybrid Scraping System\n');
  console.log('='.repeat(60));

  // Check if API key is configured
  const hasApiKey = !!process.env.ANTHROPIC_API_KEY;

  if (hasApiKey) {
    console.log('✅ API Key Found - Will use LLM extraction');
    console.log('📊 Expected: High accuracy, context-aware extraction');
  } else {
    console.log('ℹ️  No API Key - Will use regex extraction');
    console.log('📊 Expected: Fast, pattern-based extraction');
    console.log('\n💡 To enable LLM extraction:');
    console.log('   1. Copy .env.example to .env');
    console.log('   2. Add your ANTHROPIC_API_KEY');
    console.log('   3. Run this test again');
  }

  console.log('='.repeat(60));
  console.log('\n🎯 Scraping Test University...\n');

  try {
    // Test with Harvard
    const result = await scrapeSingleCompetitor(
      'Harvard Graduate School of Education',
      'Education Policy',
      'https://www.gse.harvard.edu/degrees/masters/program/epa'
    );

    console.log('\n' + '='.repeat(60));
    console.log('📊 EXTRACTION RESULTS');
    console.log('='.repeat(60));
    console.log('\nInstitution:', result.institutionName);
    console.log('Program:', result.programName);
    console.log('\n--- Extracted Data ---');
    console.log('Degree Type:', result.degreeType || '❌ Not found');
    console.log('Duration:', result.programDuration || '❌ Not found');
    console.log('Cost per Credit:', result.costPerCreditHour || '❌ Not found');
    console.log('Total Tuition:', result.totalTuition || '❌ Not found');
    console.log('Delivery Mode:', result.deliveryMode || '❌ Not found');
    console.log('Curriculum:', result.curriculumHighlights ?
      result.curriculumHighlights.substring(0, 100) + '...' :
      '❌ Not found');

    // Calculate success rate
    const fields = [
      result.degreeType,
      result.programDuration,
      result.costPerCreditHour,
      result.totalTuition,
      result.deliveryMode,
      result.curriculumHighlights
    ];
    const successCount = fields.filter(Boolean).length;
    const successRate = (successCount / 6 * 100).toFixed(1);

    console.log('\n--- Statistics ---');
    console.log(`Fields Extracted: ${successCount}/6 (${successRate}%)`);
    console.log(`Extraction Method: ${hasApiKey ? 'LLM (Claude AI)' : 'Regex (Pattern Matching)'}`);

    console.log('\n' + '='.repeat(60));
    console.log('✅ Test Complete!');
    console.log('='.repeat(60));

  } catch (error) {
    console.error('\n❌ Test Failed:', error.message);
    console.error('\nFull error:', error);
  }
}

// Run the test
testHybridScraping().catch(console.error);
