// app/api/protected/externaldata/route.ts

import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import {
  getAllCompetitorsFromCsv,
  MergedCompetitor,
} from "../../../../lib/dataMerger";
import { findUrlForCompetitor } from "../../../../lib/webScraper";
import { writeOutputFiles } from "../../../../lib/outputWriters";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || "YOUR_OPENAI_API_KEY_HERE",
});

/**
 * This is what we EXPECT back from the Deep Research call.
 * NOTE: we added `collegeName` and `programOfficialName`
 * and separated tuition + program source URLs.
 */
type DeepResearchScrapedData = {
  institutionOfficial: string | null;
  collegeName: string | null;
  programOfficialName: string | null;
  degreeType: string | null;
  programDuration: string | null;
  costPerCreditHour: string | null;
  totalTuition: string | null;
  deliveryMode: string | null;
  totalCredits: string | null;
  curriculumHighlights: string | null;
  accreditation: string | null;
  programSourceUrl: string | null;
  tuitionSourceUrl: string | null;

  // ✅ align name with prompt output
  sourceConfidence: "high" | "medium" | "low" | null;

  lastScraped: string | null;
};


/**
 * Call OpenAI "deep research" style with web_search_preview
 * for ONE institution + base program name.
 */
async function fetchWithDeepResearch(
  institution: string,
  baseProgramName: string,
  hintUrl?: string | null
): Promise<DeepResearchScrapedData | null> {
    const systemMessage = `
You are building a **high-accuracy competitor dataset** for graduate Education Policy programs.

Your job is to:
1) Locate the **correct official program page** for the given institution and program concept.
2) Extract structured program information.
3) Locate the **official tuition / financial-aid / cost** page and extract cost per credit and total tuition if stated.
4) Return a single, clean JSON object.

========================
  HARD CONSTRAINTS
========================
- Use **only official university websites** that clearly belong to the institution
  (for example *.harvard.edu, *.upenn.edu, *.stanford.edu).
- Completely **avoid**:
  - 404 or “Page not found” pages
  - Third-party sites (rankings, blogs, aggregators, etc.)
  - Test / staging domains

- If multiple programs exist, choose the one that truly corresponds to
  **Education Policy** at the **graduate / master’s** level.
- If the program name on the site is more specific than the CSV (e.g.
  "Education Policy and Statistics"), you MUST use the **exact official title**
  from the site for "programOfficialName".

========================
  VANDERBILT EXAMPLES
========================
Use these ONLY as **examples of structure** (do NOT scrape Vanderbilt itself):

- Program / academics pages typically look like:
  https://peabody.vanderbilt.edu/academics/
- Tuition / fees pages typically look like:
  https://peabody.vanderbilt.edu/admissions/tuition-and-fees/

For every competitor, you must try to find **two URLs** similar in spirit:
  - One canonical program information page (curriculum, requirements, overview).
  - One tuition / fees / financial-aid page that states cost or tuition.

========================
  COST / TUITION RULES
========================
- Prefer pages whose title or path contains words like: "tuition", "tuition and fees",
  "cost", "billing".
- Use the **most specific information** you can find for that exact program.
- If only general graduate tuition is available, you may use that, but keep the
  wording short and factual.
- If you **cannot** find trustworthy numbers, set costPerCreditHour and/or
  totalTuition to null. **Never guess numeric values.**

========================
  OUTPUT FORMAT
========================
Return **ONLY** this JSON object (no markdown, no prose, no explanation):

{
  "institutionOfficial": string | null,
  "collegeName": string | null,
  "programOfficialName": string | null,
  "degreeType": string | null,
  "programDuration": string | null,
  "costPerCreditHour": string | null,
  "totalTuition": string | null,
  "deliveryMode": string | null,
  "totalCredits": string | null,
  "curriculumHighlights": string | null,
  "accreditation": string | null,
  "programSourceUrl": string | null,
  "tuitionSourceUrl": string | null,
  "sourceConfidence": "high" | "medium" | "low"
}

========================
  FIELD GUIDANCE
========================
- "institutionOfficial": Label of the institution as written on the program page.
- "collegeName": College/school that houses the program, e.g. "Graduate School of Education".
- "programOfficialName": Exact program title from the site, e.g. "Education Policy and Analysis (Ed.M.)".
- "degreeType": e.g. "Master of Education (Ed.M.)", "M.A.", "M.Ed.", etc.
- "programDuration": Overall structure, e.g. "1 year full-time", "24 months", etc.
- "costPerCreditHour": From tuition/financial-aid/bursar page if available; short string like "$1,482 per credit hour".
- "totalTuition": Estimated total program tuition if specified; e.g. "$62,244 total tuition".
- "deliveryMode": "On-campus", "Online", "Hybrid", or similar wording.
- "totalCredits": Total credits or units required, e.g. "32 credits", "10 course units", "45 units" (or null).
- "curriculumHighlights": 1 sentence or a short phrase listing 2–4 key curriculum features.
- "accreditation": Optional accreditation string if clearly stated.
- "programSourceUrl": Canonical program information page you relied on.
- "tuitionSourceUrl": Specific tuition / cost / financial-aid page URL you used.
- "sourceConfidence": "high" if both URLs clearly match and data is explicit,
  "medium" if partially inferred from generic pages, "low" if information is very limited.

If you cannot confidently find a field, set it to null. **Do not fabricate details or numbers.**
`;

  const userLines = [
    `Institution: ${institution}`,
    `Target area: Education Policy (graduate / master's level).`,
    `Base program name from internal CSV (for context only): ${baseProgramName}`,
  ];

  if (hintUrl) {
    userLines.push(`Possible official program URL hint: ${hintUrl}`);
  }

  const userMessage = userLines.join("\n");

  console.log("[DeepResearch] Starting for:", institution, "-", baseProgramName);

  try {
    const response = await client.responses.create({
      model: "o4-mini", // light model with web_search_preview tools
      input: [
        {
          role: "system",
          content: [{ type: "input_text", text: systemMessage }],
        },
        {
          role: "user",
          content: [{ type: "input_text", text: userMessage }],
        },
      ],
      tools: [
        {
          type: "web_search_preview",
        },
      ],
      reasoning: { summary: "auto" },
    });

    const finalChunk = response.output[response.output.length - 1];
    const text =
      finalChunk.content[0].type === "output_text"
        ? finalChunk.content[0].text
        : "";

    console.log("[DeepResearch] Raw output for", institution, ":\n", text);

    let parsed: any;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      console.error(
        "[DeepResearch] ❌ Failed to parse JSON for",
        institution,
        e
      );
      return null;
    }

    const now = new Date().toISOString();

      // ✅ build scraped object (fixed field)
const scraped: DeepResearchScrapedData = {
  institutionOfficial: parsed.institutionOfficial ?? null,
  collegeName: parsed.collegeName ?? null,
  programOfficialName: parsed.programOfficialName ?? null,
  degreeType: parsed.degreeType ?? null,
  programDuration: parsed.programDuration ?? null,
  costPerCreditHour: parsed.costPerCreditHour ?? null,
  totalTuition: parsed.totalTuition ?? null,
  deliveryMode: parsed.deliveryMode ?? null,
  totalCredits: parsed.totalCredits ?? null,
  curriculumHighlights: parsed.curriculumHighlights ?? null,
  accreditation: parsed.accreditation ?? null,
  programSourceUrl: parsed.programSourceUrl ?? null,
  tuitionSourceUrl: parsed.tuitionSourceUrl ?? null,
  sourceConfidence: parsed.sourceConfidence ?? null,  // ✅ correct
  lastScraped: now,
};

    console.log(
      "[DeepResearch] ✅ Parsed structured data for",
      institution,
      scraped
    );
    return scraped;
  } catch (err) {
    console.error("[DeepResearch] ❌ API error for", institution, err);
    return null;
  }
}

/**
 * POST /api/protected/externaldata
 * Reads internal CSV, enriches each row using Deep Research,
 * and writes JSON/CSV outputs.
 */
export async function POST(req: NextRequest) {
  console.log(
    "[API] ==================== STARTING EXTERNAL DATA FETCH (Deep Research) ===================="
  );

  try {
    // Step 1: get all competitors from CSV
    console.log("[API] Step 1: Loading competitors from internal CSV...");
    const internalCompetitors = getAllCompetitorsFromCsv();

    if (internalCompetitors.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "No competitors found in internal CSV file.",
          step: "csv-reading",
        },
        { status: 500 }
      );
    }

    console.log(
      `[API] ✅ Found ${internalCompetitors.length} competitors in CSV`
    );

    // Step 2: Deep Research per competitor
    const enriched: MergedCompetitor[] = [];

    for (let i = 0; i < internalCompetitors.length; i++) {
      const competitor = internalCompetitors[i];
      console.log(
        `[API] === ${i + 1}/${internalCompetitors.length}: ${
          competitor.Institution
        } ===`
      );

      const hintUrl = findUrlForCompetitor(
        competitor.Institution,
        competitor.Program
      );
      console.log(
        "[API] URL hint:",
        hintUrl || "NONE",
        "for institution:",
        competitor.Institution
      );

      let scraped: DeepResearchScrapedData | null = null;

      try {
        scraped = await fetchWithDeepResearch(
          competitor.Institution,
          competitor.Program,
          hintUrl
        );
      } catch (scrapeErr) {
        console.error(
          `[API] Deep Research FAILED for ${competitor.Institution}:`,
          scrapeErr
        );
        scraped = null;
      }

      if (scraped) {
        console.log("SCRAPE RESULT", competitor.Institution, {
          collegeName: scraped.collegeName,
          programOfficialName: scraped.programOfficialName,
          degreeType: scraped.degreeType,
          duration: scraped.programDuration,
          costPerCredit: scraped.costPerCreditHour,
          totalTuition: scraped.totalTuition,
          totalCredits: scraped.totalCredits,
          deliveryMode: scraped.deliveryMode,
        });
      }

      // Build merged row for front-end & CSV/JSON export.
      const mergedRow: MergedCompetitor = {
        // --- internal CSV fields (unchanged) ---
        Program: competitor.Program, // CSV label, kept for reference
        cip_codes_used: competitor.cip_codes_used,
        Institution: competitor.Institution,
        app_percentile: competitor.app_percentile,
        admissibility_percentile: competitor.admissibility_percentile,
        win_percentile: competitor.win_percentile,
        overall_percentile: competitor.overall_percentile,

        // --- NEW external fields ---
        institutionOfficial: scraped?.institutionOfficial || null,
        collegeName: scraped?.collegeName || null,
        programOfficialName: scraped?.programOfficialName || null,
        degreeType: scraped?.degreeType || null,
        programDuration: scraped?.programDuration || null,
        costPerCreditHour: scraped?.costPerCreditHour || null,
        totalTuition: scraped?.totalTuition || null,
        deliveryMode: scraped?.deliveryMode || null,
        totalCredits: scraped?.totalCredits || null,
        curriculumHighlights: scraped?.curriculumHighlights || null,
        accreditation: scraped?.accreditation || null,
        programSourceUrl: scraped?.programSourceUrl || null,
        tuitionSourceUrl: scraped?.tuitionSourceUrl || null,
        lastScraped: scraped?.lastScraped || null,
      };

      enriched.push(mergedRow);

      console.log("[API] Final merged row:", {
        institution: mergedRow.Institution,
        college: mergedRow.collegeName,
        programShown: mergedRow.programOfficialName || mergedRow.Program,
        tuition: mergedRow.totalTuition,
        enriched: !!scraped,
      });

      if (i < internalCompetitors.length - 1) {
        console.log("[API] Waiting 1 second before next Deep Research call…");
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }

    console.log(
      `[API] ✅ Completed Deep Research for ${enriched.length} competitors`
    );

    // Step 3: write output files
    console.log("[API] Step 3: Writing output files…");
    const outputResult = await writeOutputFiles(enriched);

    if (!outputResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: outputResult.error || "Failed to write output files",
          step: "output",
        },
        { status: 500 }
      );
    }

    const withScraped = enriched.filter((r) => r.lastScraped).length;

    console.log(
      "[API] ✅ EXTERNAL DATA FETCH COMPLETE. Enriched records:",
      withScraped
    );

    return NextResponse.json({
      success: true,
      lastScraped: new Date().toISOString(),
      rows: enriched,
      summary: {
        totalRecords: enriched.length,
        recordsWithScrapedData: withScraped,
        recordsWithoutScrapedData: enriched.length - withScraped,
        generatedAt: new Date().toISOString(),
        outputFiles: {
          json: outputResult.jsonPath || null,
          csv: outputResult.csvPath || null,
        },
      },
      message: `Successfully processed ${enriched.length} competitor records from CSV. ${withScraped} records enhanced with Deep Research data.`,
    });
  } catch (err: any) {
    console.error("[API] External data processing failed:", err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || "Unknown server error",
        step: "unknown",
      },
      { status: 500 }
    );
  }
}

/**
 * Simple GET for health-check & debugging
 */
export async function GET() {
  console.log("[API] GET /externaldata");

  try {
    const competitors = getAllCompetitorsFromCsv();
    const testUrl = findUrlForCompetitor(
      "Harvard Graduate School of Education",
      "Education Policy"
    );

    return NextResponse.json({
      message:
        "External data API endpoint. Use POST to trigger Deep Research + data merge.",
      csvCompetitors: competitors.length,
      harvardUrlFound: !!testUrl,
      harvardUrl: testUrl || null,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        message: "External data API endpoint - setup error",
        error: err?.message || "Unknown error",
        status: "error",
      },
      { status: 500 }
    );
  }
}
