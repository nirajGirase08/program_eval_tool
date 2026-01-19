/**
 * Test US News scraping with Playwright
 * US News has anti-bot protection, so we need browser automation
 */

const { chromium } = require('playwright');

async function testUSNews() {
  console.log('\n🔍 Testing US News Page\n');
  console.log('URL: https://www.usnews.com/best-colleges/harvard-university-2155/paying');
  console.log('='.repeat(80));

  let browser;
  try {
    console.log('\n[1] Launching browser...');
    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();

    // Set viewport and user agent
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.setExtraHTTPHeaders({
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
    });

    console.log('[2] Navigating to page...');
    const response = await page.goto('https://www.usnews.com/best-colleges/harvard-university-2155/paying', {
      waitUntil: 'networkidle',
      timeout: 30000
    });

    console.log(`[3] Response status: ${response.status()}`);

    if (response.status() === 200) {
      console.log('✅ Page loaded successfully!\n');

      // Wait for content to load
      await page.waitForTimeout(3000);

      // Get page title
      const title = await page.title();
      console.log(`📄 Page Title: ${title}\n`);

      // Get page content
      const content = await page.content();
      console.log(`📦 Page size: ${content.length} characters\n`);

      // Search for tuition data
      const bodyText = await page.evaluate(() => document.body.innerText);

      console.log('💰 Searching for tuition/cost data...\n');

      // Look for dollar amounts
      const dollarMatches = bodyText.match(/\$[\d,]+/g);
      if (dollarMatches) {
        console.log(`✅ Found ${dollarMatches.length} dollar amounts:`);
        dollarMatches.slice(0, 10).forEach((amount, i) => {
          console.log(`   ${i + 1}. ${amount}`);
        });
      } else {
        console.log('❌ No dollar amounts found');
      }

      console.log('\n📊 Searching for keywords...\n');

      // Search for key terms
      const keywords = ['tuition', 'in-state', 'out-of-state', 'room and board', 'fees', 'total cost'];
      for (const keyword of keywords) {
        const regex = new RegExp(keyword, 'i');
        if (regex.test(bodyText)) {
          console.log(`   ✅ Found: "${keyword}"`);

          // Extract context around keyword
          const contextRegex = new RegExp(`.{0,50}${keyword}.{0,100}`, 'i');
          const match = bodyText.match(contextRegex);
          if (match) {
            console.log(`      Context: "${match[0].trim().substring(0, 100)}..."`);
          }
        } else {
          console.log(`   ❌ Not found: "${keyword}"`);
        }
      }

      // Check if page has paywalls or blocks
      console.log('\n🚧 Checking for blocks/paywalls...\n');

      if (bodyText.toLowerCase().includes('subscribe') || bodyText.toLowerCase().includes('sign in')) {
        console.log('⚠️  Page may have paywall or subscription requirement');
      }

      if (bodyText.toLowerCase().includes('access denied') || bodyText.toLowerCase().includes('blocked')) {
        console.log('❌ Page access may be blocked');
      }

      // Try to find specific selectors
      console.log('\n🎯 Looking for specific data elements...\n');

      const selectors = [
        { name: 'Tuition sections', selector: '[class*="tuition"]' },
        { name: 'Cost sections', selector: '[class*="cost"]' },
        { name: 'Price sections', selector: '[class*="price"]' },
        { name: 'Tables', selector: 'table' },
      ];

      for (const { name, selector } of selectors) {
        const elements = await page.$$(selector);
        if (elements.length > 0) {
          console.log(`   ✅ Found ${elements.length} ${name}`);
          // Get text from first element
          const text = await elements[0].innerText();
          if (text && text.length > 0) {
            console.log(`      Sample: "${text.substring(0, 100)}..."`);
          }
        } else {
          console.log(`   ❌ No ${name} found`);
        }
      }

    } else {
      console.log(`❌ Failed to load page. Status: ${response.status()}`);
    }

  } catch (error) {
    console.error('\n❌ ERROR:', error.message);
  } finally {
    if (browser) {
      await browser.close();
    }
  }

  console.log('\n' + '='.repeat(80));
  console.log('✅ Test Complete\n');
}

testUSNews().catch(console.error);
