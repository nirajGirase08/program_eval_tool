# 🔍 Debugging University of Chicago - Cost Data Returns Null

## ❌ Problem

University of Chicago has a `costUrl` configured but cost data comes back as `null`:
- totalTuition: `null`
- costPerCreditHour: `null`

---

## 🔬 Investigation

### 1. Configuration Check ✅
```json
{
  "institution": "University of Chicago",
  "url": "https://harris.uchicago.edu/academics/degrees/master-public-policy-mpp",
  "costUrl": "https://bursar.uchicago.edu/tuition-and-fees/..."
}
```
**Status**: Configuration is correct

### 2. URL Accessibility ✅
```bash
curl -A "Mozilla/5.0..." https://bursar.uchicago.edu/...
HTTP/2 200 OK
```
**Status**: URL loads successfully with browser headers

### 3. Page Analysis ⚠️ **FOUND THE ISSUE**

The UChicago bursar page is a **React Single-Page Application (SPA)**:

```html
<div id="root"><div></div></div>  ← Empty! Data loads via JavaScript
<script src="/dist/intranet/static/js/..."></script>
```

**Problem**:
- Our `fetch()` gets the **initial HTML** (empty)
- The actual tuition data loads **after** JavaScript executes
- We get empty `<div>` tags, no price data

**The tuition tables exist, but they're rendered by JavaScript!**

---

## 🎯 Root Cause

### What Happens Now:
```
Step 1: fetch(costUrl)
   ↓
   Gets initial HTML (empty React shell)
   ↓
Step 2: Send to OpenAI
   ↓
   OpenAI analyzes: <div id="root"></div> (no data!)
   ↓
Result: null (no tuition found)
```

### What SHOULD Happen:
```
Step 1: fetch(costUrl) fails to get data
   ↓
Step 2: Use Playwright (headless browser)
   ↓
   Browser executes JavaScript
   Browser waits for React to render
   Gets fully rendered HTML with tuition tables
   ↓
Step 3: Send complete HTML to OpenAI
   ↓
Result: $22,191, $9,395, etc. (data found!)
```

---

## 🔧 The Issue in Code

In `lib/webScraper.ts`, line ~350-370:

```typescript
// Fetch cost page content (if costUrl provided)
if (costUrl) {
  try {
    const costResponse = await fetch(costUrl, {
      headers: { 'User-Agent': '...' }
    });

    if (costResponse.ok) {
      costPageContent = await costResponse.text();
      // ⚠️ PROBLEM: This HTML is empty (React shell)
      //    No fallback to Playwright for cost pages!
    }
  } catch (error) {
    // ...
  }
}
```

**Missing**: Playwright fallback for cost pages!

---

## ✅ Solutions

### Option 1: Add Playwright Fallback for Cost Pages (Recommended)

Update the cost page fetching to try Playwright if fetch() returns empty/inadequate data:

```typescript
// Fetch cost page with Playwright fallback
if (costUrl) {
  console.log(`[SCRAPER] Fetching cost page for ${institution}...`);

  try {
    // Try fetch first
    const costResponse = await fetch(costUrl, { headers: {...} });

    if (costResponse.ok) {
      costPageContent = await costResponse.text();

      // Check if content is meaningful (not just empty React shell)
      if (costPageContent.length < 5000 || !costPageContent.includes('tuition')) {
        console.log(`[SCRAPER] Cost page seems empty, trying Playwright...`);
        throw new Error('Empty content, need Playwright');
      }
    } else {
      throw new Error(`HTTP ${costResponse.status}`);
    }
  } catch (fetchError) {
    // Fallback to Playwright
    if (browser) {
      const page = await browser.newPage();
      try {
        await page.goto(costUrl, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(3000); // Wait for React to render
        costPageContent = await page.content();
        console.log(`[SCRAPER] ✅ Cost page fetched via Playwright`);
      } finally {
        await page.close();
      }
    }
  }
}
```

### Option 2: Always Use Playwright for Cost Pages

Since cost pages are often JavaScript-heavy, always use Playwright:

```typescript
if (costUrl && browser) {
  const page = await browser.newPage();
  try {
    await page.goto(costUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    costPageContent = await page.content();
  } finally {
    await page.close();
  }
}
```

### Option 3: Find Alternative Cost URL

Use a different page that has static HTML:
- Harris School's own tuition page (if available)
- Graduate Financial Aid office page
- Program-specific cost information

---

## 🎯 Immediate Action Required

The code needs to be updated to handle JavaScript-heavy cost pages.

**Current behavior**:
- ❌ Cost page: fetch() → empty HTML → OpenAI sees no data → `null`

**Fixed behavior**:
- ✅ Cost page: fetch() → detect empty → Playwright → full HTML → OpenAI extracts data → `$22,191`

---

## 📊 Why Harvard Works But UChicago Doesn't

| University | Cost Page Type | Fetch Works? | Result |
|------------|---------------|--------------|--------|
| **Harvard** | Static HTML | ✅ Yes | Gets tuition data |
| **UChicago** | React SPA | ❌ No | Gets empty shell |

Harvard's cost page serves **pre-rendered HTML** with data.
UChicago's cost page serves **JavaScript that loads data** after page load.

---

## ✅ Recommendation

**Implement Option 1**: Add Playwright fallback for cost pages.

This ensures:
- Fast fetch() for simple pages (Harvard)
- Automatic Playwright fallback for JS-heavy pages (UChicago)
- Best of both worlds

Would you like me to implement this fix?
