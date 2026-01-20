// app/api/protected/ai-report/route.ts

import { NextResponse } from "next/server";
import OpenAI from "openai";
import fs from "fs";
import path from "path";

const apiKey = process.env.OPENAI_API_KEY;

const client = new OpenAI({
  apiKey,
});

export async function POST() {
  try {
    // 1) Validate API key
    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          error:
            "OPENAI_API_KEY is not set. Add it to .env.local and restart `npm run dev`.",
        },
        { status: 500 }
      );
    }
    if (!apiKey.startsWith("sk-")) {
      return NextResponse.json(
        {
          success: false,
          error:
            "OPENAI_API_KEY does not look correct (should start with 'sk-'). Check .env.local.",
        },
        { status: 500 }
      );
    }

    // 2) Load merged dataset from Phase 2
    const phase2Path = path.join(
      process.cwd(),
      "data",
      "external_competitors_latest.json"
    );

    if (!fs.existsSync(phase2Path)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Phase 2 output not found. Run 'Fetch External Data' first so external_competitors_latest.json exists.",
        },
        { status: 500 }
      );
    }

    const jsonText = fs.readFileSync(phase2Path, "utf8");
    const parsed = JSON.parse(jsonText);

    // ✅ Robustly extract array of rows from many shapes
    let rows: any[] = [];
    if (Array.isArray(parsed)) {
      rows = parsed;
    } else if (parsed && typeof parsed === "object") {
      const obj = parsed as any;
      if (Array.isArray(obj.rows)) {
        rows = obj.rows;
      } else {
        const keys = Object.keys(obj);
        const arrayKey = keys.find((k) => Array.isArray(obj[k]));
        if (arrayKey) {
          rows = obj[arrayKey];
          console.log(
            `[AI-REPORT] Using array field "${arrayKey}" from Phase 2 JSON`
          );
        }
      }
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Phase 2 JSON is not in the expected format. Could not find a non-empty array of competitors.",
        },
        { status: 500 }
      );
    }

    console.log("[AI-REPORT] Loaded rows:", rows.length);

    // 3) Load Vanderbilt official baseline from local JSON (seeded from catalog)
    const vandyPath = path.join(
      process.cwd(),
      "data",
      "vanderbilt_peabody_baseline.json"
    );

    let vanderbiltBaseline: any = null;
    if (fs.existsSync(vandyPath)) {
      try {
        const raw = fs.readFileSync(vandyPath, "utf8");
        vanderbiltBaseline = JSON.parse(raw);
        console.log("[AI-REPORT] Loaded Vanderbilt baseline ✅");
      } catch (e) {
        console.warn("[AI-REPORT] Vanderbilt baseline JSON invalid ❌");
        vanderbiltBaseline = null;
      }
    } else {
      console.warn("[AI-REPORT] Vanderbilt baseline file not found.");
    }

    const vandyBaselineText = vanderbiltBaseline
      ? `
VANDERBILT OFFICIAL BASELINE (from catalog JSON):
- Institution: ${vanderbiltBaseline.institutionOfficial}
- College: ${vanderbiltBaseline.collegeName}
- Program: ${vanderbiltBaseline.programOfficialName}
- Degree Type: ${vanderbiltBaseline.degreeType}
- Duration: ${vanderbiltBaseline.programDuration}
- Delivery: ${vanderbiltBaseline.deliveryMode}
- Total Credits: ${vanderbiltBaseline.totalCredits}
- Cost per Credit: ${vanderbiltBaseline.costPerCreditHour}
- Total Tuition: ${vanderbiltBaseline.totalTuition}
- Curriculum Highlights: ${vanderbiltBaseline.curriculumHighlights}
- Program URL: ${vanderbiltBaseline.programSourceUrl}
- Tuition URL: ${vanderbiltBaseline.tuitionSourceUrl}
`
      : `
VANDERBILT OFFICIAL BASELINE:
Not available (baseline JSON missing).
`;

    // 4) Compute simple metrics for the cards
    const tuitionNumbers = rows
      .map((r: any) => r.totalTuition as string | null)
      .filter((v: any) => v)
      .map((v: string) => Number(String(v).replace(/[^0-9]/g, "")))
      .filter((n) => !Number.isNaN(n));

    const avgTuition =
      tuitionNumbers.length > 0
        ? Math.round(
            tuitionNumbers.reduce((a, b) => a + b, 0) / tuitionNumbers.length
          )
        : null;

    const onlineCount = rows.filter(
      (r: any) =>
        typeof r.deliveryMode === "string" &&
        r.deliveryMode.toLowerCase().includes("online")
    ).length;

    const hybridCount = rows.filter(
      (r: any) =>
        typeof r.deliveryMode === "string" &&
        r.deliveryMode.toLowerCase().includes("hybrid")
    ).length;

    const totalCompetitors = rows.length;

    const metrics = {
      avgTuition,
      totalCompetitors,
      onlineCount,
      hybridCount,
    };

    // 5) Build short competitor summary lines (to avoid huge prompt)
    const shortSummaryLines = rows
      .slice(0, 8)
      .map((r: any) => {
        return `- ${r.Institution} — ${r.programOfficialName || r.Program || "N/A"}; degree: ${
          r.degreeType || "N/A"
        }; duration: ${r.programDuration || "N/A"}; delivery: ${
          r.deliveryMode || "N/A"
        }; tuition: ${r.totalTuition || "N/A"}`;
      })
      .join("\n");

    // 6) Build prompt for AI analysis
    const prompt = `
You are an AI analyst generating a competitor report for Vanderbilt.

${vandyBaselineText}

Competitor summary:
${shortSummaryLines}

Metrics:
- Average competitor tuition (numeric-only): ${avgTuition ? `$${avgTuition}` : "Unknown"}
- Total competitors: ${totalCompetitors}
- Online programs: ${onlineCount}
- Hybrid programs: ${hybridCount}

Write a concise report in plain English with sections:
1. Quick Metrics Summary (1 short paragraph)
2. Why students might choose competitors (3–5 bullet points)
3. Why students might choose Vanderbilt (3–5 bullet points)
4. Key program differences (3–5 bullet points)

Use clear headings like:
1. **Quick Metrics Summary**
2. **Why students might choose competitors**
3. **Why students might choose Vanderbilt**
4. **Key program differences**

Do NOT include code or JSON in your answer.
`;

    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input: prompt,
    });

    const output =
      response.output?.[response.output.length - 1]?.content?.[0]?.text ??
      "No analysis generated.";

    // 7) Build Program Feature Comparison rows for frontend table
    const comparisonRows = rows.map((r: any) => ({
      institution: r.Institution,
      degree: r.programOfficialName || r.degreeType || r.Program || null,
      duration: r.programDuration || null,
      deliveryMode: r.deliveryMode || null,
      feature: r.curriculumHighlights || null,
      programSourceUrl: r.programSourceUrl || null,
      tuitionSourceUrl: r.tuitionSourceUrl || null,
    }));

    // Add Vanderbilt to top of the comparison table
    if (vanderbiltBaseline) {
      comparisonRows.unshift({
        institution: vanderbiltBaseline.institutionOfficial,
        degree: vanderbiltBaseline.programOfficialName,
        duration: vanderbiltBaseline.programDuration,
        deliveryMode: vanderbiltBaseline.deliveryMode,
        feature: vanderbiltBaseline.curriculumHighlights,
        programSourceUrl: vanderbiltBaseline.programSourceUrl,
        tuitionSourceUrl: vanderbiltBaseline.tuitionSourceUrl,
      });
    }

    return NextResponse.json({
      success: true,
      analysis: output,
      metrics,
      comparisonRows,
      vanderbiltBaseline, // optional for debugging or display later
    });
  } catch (err: any) {
    console.error("[AI-REPORT] Error:", err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || "Unknown server error",
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    success: true,
    message:
      "AI report endpoint is ready. Use POST to generate the Phase 3 analysis.",
  });
}
