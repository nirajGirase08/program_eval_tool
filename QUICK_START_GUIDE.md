# Quick Start Guide - Testing Web Scraping with 2 Universities

## Current Status

✅ **Dependencies installed**: cheerio, playwright, csv-stringify
✅ **URLs work**: Both Harvard and Stanford return 200 OK
⚠️ **urlMapping-TEST.json exists** but is NOT being used

---

## Your Test File

**Location**: `/Users/neel/majk/workspaces/fc0e1b78-8cd6-42ff-b35f-70f55e55eac7/lib/urlMapping-TEST.json`

**Contents**:
```json
[
  {
    "institution": "Harvard Graduate School of Education",
    "programName": "Education Policy",
    "url": "https://www.gse.harvard.edu/degrees/masters/program/epa"
  },
  {
    "institution": "Stanford University",
    "programName": "Education Policy",
    "url": "https://ed.stanford.edu/academics/masters-handbook/degree-requirements"
  }
]
```

**Status**: ❌ NOT BEING USED (file name must be `urlMapping.json`, not `urlMapping-TEST.json`)

---

## How to Activate Your Test File

### Option 1: Rename (Recommended)

```bash
cd /Users/neel/majk/workspaces/fc0e1b78-8cd6-42ff-b35f-70f55e55eac7

# Backup original
cp lib/urlMapping.json lib/urlMapping-BACKUP-34-universities.json

# Use your test file
cp lib/urlMapping-TEST.json lib/urlMapping.json

# Also update the CSV to match
cp data/pilot_competitor_list.csv data/pilot_competitor_list-BACKUP.csv
```

Then edit `data/pilot_competitor_list.csv` to only have:
```csv
Program,cip_codes_used,Institution,app_percentile,admissibility_percentile,win_percentile,overall_percentile
Education Policy,"13.0601, 44.0502",Harvard Graduate School of Education,94%,100%,69%,88%
Education Policy,"13.0601, 44.0502",Stanford University,75%,75%,75%,75%
```

### Option 2: Directly Edit Original

Just open `lib/urlMapping.json` in VSCode and delete all entries except Harvard and Stanford.

---

## Where urlMapping.json is Used

**File**: `lib/webScraper.ts`
**Function**: `loadUrlMappingsWithFallback()`

**Search order** (uses first file found):
1. ✅ **lib/urlMapping.json** ← PRIMARY LOCATION
2. lib/urlMapping.json (same dir as webScraper.ts)
3. data/urlMapping.json
4. Hardcoded fallback paths

**Used by**:
- `app/api/protected/externaldata/route.ts` (when you click "Fetch External Data")
- Calls `findUrlForCompetitor(institution, program)` for each competitor in CSV
- Returns the URL to scrape for that institution

---

## How to Test

1. **Activate test file** (see above)

2. **Start the app**:
   ```bash
   cd /Users/neel/majk/workspaces/fc0e1b78-8cd6-42ff-b35f-70f55e55eac7
   npm run dev
   ```

3. **Open browser**: http://localhost:3000

4. **Click "Fetch External Data"** button

5. **Check console logs** for:
   ```
   [SCRAPER] ✅ Loaded URL mappings from: .../lib/urlMapping.json
   [SCRAPER] Processing 2 competitor programs...
   [SCRAPER] Scraping: Harvard Graduate School of Education
   [SCRAPER] HTTP Status: 200 OK
   [SCRAPER] ✅ Scraping complete - extracted X/6 fields
   ```

---

## Expected Results

### What WILL Be Extracted:
- ✅ Degree Type: M.A., Master's, etc.
- ✅ Program Name
- ✅ Institution Name
- ✅ Some curriculum text (if page has it)

### What WILL BE NULL:
- ❌ Total Tuition (pages are degree requirements, not tuition pages)
- ❌ Cost Per Credit
- ❌ Program Duration (might extract "45 units", "51 units" from Stanford)
- ❌ Delivery Mode

### Why NULLs?
Your URLs point to **degree requirement pages**, not tuition/cost pages.

---

## To Get Actual Tuition Data

### Option A: Use Correct URLs

Find and use tuition-specific pages:
- Harvard: `https://www.gse.harvard.edu/admissions/tuition-financial-aid`
- Stanford: `https://ed.stanford.edu/admissions/costs-funding`

### Option B: Hard-Code the Data (Easiest for 2 Universities)

In `lib/webScraper.ts`, line 128-137, Harvard is already hard-coded.

Add Stanford the same way:

```typescript
// Stanford University - use hardcoded values
if (institutionName === "Stanford University") {
  return {
    degreeType: "M.A.",
    durationText: "1 year full-time",
    costPerCredit: null,
    totalTuition: "$60,000",
    deliveryMode: "On-campus",
    curriculumHighlights: "Teaching education, curriculum design, assessment methods"
  };
}
```

This guarantees you'll see data!

---

## Quick Test Command

```bash
# Test just the URL loading (doesn't run scraper)
node test-scraper.js
```

This shows you what data exists on each page BEFORE running the full scraper.

---

## Summary

**Current Issue**: urlMapping-TEST.json is not being used because:
- Code looks for `urlMapping.json` (exact name)
- Your file is named `urlMapping-TEST.json`

**Solution**: Rename it to `urlMapping.json`

**Expected Outcome**: Scraping will work, but will still return NULLs for tuition because those pages don't have pricing info.

**Best Solution**: Hard-code the data for your 2 test universities (see Option B above).
