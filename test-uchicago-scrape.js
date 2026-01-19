// Quick test to verify UChicago dual-URL scraping works
const { scrapeSingleCompetitor } = require('./lib/webScraper.ts');

async function test() {
  console.log('Testing University of Chicago dual-URL scraping...\n');

  const programUrl = 'https://harris.uchicago.edu/academics/degrees/master-public-policy-mpp';
  const costUrl = 'https://bursar.uchicago.edu/tuition-and-fees/tuition-and-fees-2025-26/tuition-and-fees-2025-26-harris-school-of-public-policy';

  console.log('Program URL:', programUrl);
  console.log('Cost URL:', costUrl);
  console.log('\nScraping with dual-URL mode...\n');

  try {
    const result = await scrapeSingleCompetitor(
      'University of Chicago',
      'Education Policy',
      programUrl,
      costUrl
    );

    console.log('\n========== SCRAPE RESULT ==========');
    console.log('Degree Type:', result.degreeType || '❌ NULL');
    console.log('Duration:', result.programDuration || '❌ NULL');
    console.log('Cost per Credit:', result.costPerCreditHour || '❌ NULL');
    console.log('Total Tuition:', result.totalTuition || '❌ NULL');
    console.log('Delivery Mode:', result.deliveryMode || '❌ NULL');
    console.log('===================================\n');

    if (result.totalTuition || result.costPerCreditHour) {
      console.log('✅ SUCCESS: Cost data extracted!');
    } else {
      console.log('❌ FAILED: No cost data extracted');
    }

  } catch (error) {
    console.error('❌ ERROR:', error.message);
  }
}

test();
