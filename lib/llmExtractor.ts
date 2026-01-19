/**
 * LLM-Powered Semantic Extraction Layer using OpenAI API
 *
 * This module uses OpenAI's API to extract structured data from raw HTML content.
 * It's the "smart" layer in our hybrid scraping system.
 */

export interface ExtractedProgramData {
  degreeType: string | null;
  programDuration: string | null;
  costPerCreditHour: string | null;
  totalTuition: string | null;
  deliveryMode: string | null;
  curriculumHighlights: string | null;
}

/**
 * Extract structured program data from HTML using OpenAI API
 * Supports dual-URL mode: separate HTML for program details and cost info
 */
export async function extractProgramDataWithLLM(
  html: string,
  institutionName: string,
  programName: string,
  costHtml?: string // Optional: separate HTML for cost information
): Promise<ExtractedProgramData> {
  const mode = costHtml ? 'dual-URL' : 'single-URL';
  console.log(`[LLM] Extracting data for ${institutionName} using OpenAI (${mode} mode)...`);

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'OPENAI_API_KEY not found in environment variables. ' +
      'Please create a .env file with your API key. ' +
      'See .env.example for template.'
    );
  }

  // NEW APPROACH: Send HTML directly to OpenAI without stripping tags
  // GPT-4o is excellent at parsing HTML and preserves ALL structure
  const maxLength = 200000; // Increase limit (~50k tokens)

  // Clean HTML but KEEP structure - only remove scripts/styles/comments
  function cleanHtml(rawHtml: string): string {
    return rawHtml
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '') // Remove HTML comments
      .trim();
  }

  const truncatedHtml = html.length > maxLength
    ? html.substring(0, maxLength) + '\n\n[... HTML truncated for length ...]'
    : html;

  const textContent = cleanHtml(truncatedHtml);

  // For cost page, also keep full HTML structure
  let costTextContent = '';
  if (costHtml) {
    const truncatedCostHtml = costHtml.length > maxLength
      ? costHtml.substring(0, maxLength) + '\n\n[... HTML truncated for length ...]'
      : costHtml;

    costTextContent = cleanHtml(truncatedCostHtml);
  }

  const systemPrompt = `You are a precise data extraction assistant specializing in university program information.
You analyze HTML webpage content and extract structured data in JSON format.
You are expert at parsing HTML tables, lists, and semantic markup.
Always return valid JSON with the exact structure requested. Do not make assumptions - only extract clearly stated information.`;

  // Build prompt based on whether we have separate cost page
  let userPrompt;

  if (costHtml) {
    // Dual-URL mode: separate pages for program details and cost
    userPrompt = `Analyze these TWO university program webpages (provided as HTML) and extract specific information into JSON format.

Institution: ${institutionName}
Program: ${programName}

You have TWO sources of information (both in HTML format):
1. PROGRAM PAGE HTML: Contains degree type, duration, delivery mode, curriculum
2. COST PAGE HTML: Contains tuition tables, cost per credit, fees

Extract these fields (return null if not found):
1. degreeType: From PROGRAM PAGE - degree type (e.g., "M.A.", "M.S.", "Ed.M.", "Ph.D.", "M.P.P.")
2. programDuration: From PROGRAM PAGE - length (e.g., "1 year", "2 years", "24 months")
3. costPerCreditHour: From COST PAGE - cost per credit/unit/course (e.g., "$1,575 per unit", "$2,168 per credit")
4. totalTuition: From COST PAGE - total program tuition or per-quarter for full-time students (e.g., "$52,032", "$70,000")
5. deliveryMode: From PROGRAM PAGE - format (e.g., "On-campus", "Online", "Hybrid")
6. curriculumHighlights: From PROGRAM PAGE - brief description (max 200 chars)

CRITICAL RULES FOR COST EXTRACTION FROM HTML TABLES:
YOU MUST FOLLOW THESE RULES EXACTLY - THIS IS THE MOST IMPORTANT PART:

1. PARSING HTML TABLES:
   - Find <table> tags that contain tuition/cost information
   - Each <tr> (table row) contains cells: <td> (data) and <th> (header)
   - Match the row label (program type) with the corresponding dollar amount in the same row
   - Example: <tr><td>MS, MPP, MA (3 Courses)</td><td>22,191</td></tr>
            This means "3 Courses" costs $22,191

2. SELECTING THE CORRECT TUITION ROW:
   For Master's programs (MA, MS, MPP, M.Ed, etc.):
   - PRIORITY 1: Look for rows with "3 courses" or "4 courses" - THIS IS STANDARD FULL-TIME
   - PRIORITY 2: If no course count, look for "Master", "Graduate", "MS", "MA", "MPP"
   - PRIORITY 3: If multiple master's rates exist, choose the MIDDLE option (not cheapest, not most expensive)

   NEVER CHOOSE:
   - "1 course" or "2 courses" (part-time, too low)
   - "Greater than 4 courses" or ">4" or "5+ courses" (overload, too high)
   - "Doctoral" or "PhD" or "Pro Forma" (wrong program level)
   - "Undergraduate" or "Non-degree" (wrong program level)

3. OUTPUT FORMAT:
   - Include dollar sign and commas: "$22,191" not "22191"
   - If quarterly: add "(per quarter)" - example: "$22,191 per quarter"
   - If annual: just the amount - example: "$52,872"
   - Use standard abbreviations: M.A. not MA, M.P.P. not MPP

4. IF YOU CANNOT FIND TUITION:
   - Search the ENTIRE HTML for any dollar amounts between $10,000 and $100,000
   - Look near keywords: "tuition", "cost", "fee", "master", "graduate"
   - Return null ONLY if absolutely no tuition information exists

EXAMPLE - University of Chicago Table:
HTML: <tr><td>MS, MPP, and MA (1 Course)</td><td>9,395</td></tr>
      <tr><td>MS, MPP, and MA (3 Courses)</td><td>22,191</td></tr>
      <tr><td>MS, MPP, and MA (4 Courses)</td><td>28,981</td></tr>
      <tr><td>MS, MPP, and MA (Greater than 4 Courses)</td><td>35,355</td></tr>

CORRECT CHOICE: "$22,191 per quarter" (3 courses is standard full-time)
WRONG: $9,395 (part-time), $35,355 (overload)

Return ONLY valid JSON:
{
  "degreeType": "string or null",
  "programDuration": "string or null",
  "costPerCreditHour": "string or null",
  "totalTuition": "string or null",
  "deliveryMode": "string or null",
  "curriculumHighlights": "string or null"
}

=== PROGRAM PAGE HTML ===
${textContent.substring(0, 50000)}

=== COST PAGE HTML ===
${costTextContent.substring(0, 50000)}`;

    // Debug: log cost page content
    if (institutionName.includes('Chicago') || institutionName.includes('Harvard')) {
      console.log(`[LLM DEBUG] ${institutionName} cost page length:`, costTextContent.length);
      console.log(`[LLM DEBUG] ${institutionName} cost page sample (chars 1000-3000):`, costTextContent.substring(1000, 3000));
      console.log(`[LLM DEBUG] Searching for "tuition" keyword:`, costTextContent.toLowerCase().includes('tuition') ? '✅ FOUND' : '❌ NOT FOUND');
      console.log(`[LLM DEBUG] Searching for "$" or numbers:`, /\$[\d,]+|\d{4,}/.test(costTextContent) ? '✅ FOUND' : '❌ NOT FOUND');
    }
  } else {
    // Single-URL mode: one page with all information
    userPrompt = `Analyze this university program webpage (provided as HTML) and extract specific information into JSON format.

Institution: ${institutionName}
Program: ${programName}

Extract these fields (return null if not found):
1. degreeType: The degree type (e.g., "M.A.", "M.S.", "Ed.M.", "Ph.D.", "M.P.P.")
2. programDuration: Program length (e.g., "1 year", "2 years", "24 months", "3 semesters")
3. costPerCreditHour: Cost per credit/unit (e.g., "$1,575 per unit", "$2,168 per credit")
4. totalTuition: Total tuition cost (e.g., "$52,032", "$70,000")
5. deliveryMode: Delivery format (e.g., "On-campus", "Online", "Hybrid")
6. curriculumHighlights: Brief curriculum description (max 200 chars)

IMPORTANT RULES:
- Parse HTML structure carefully (tables, lists, headings)
- Only extract information that is clearly stated
- Do not make assumptions or infer information
- For costs, include dollar sign and use comma separators (e.g., "$52,032")
- Use standard degree abbreviations (M.A. not MA, Ph.D. not PhD)
- If multiple tuition amounts exist, prioritize the one labeled as "tuition"
- For curriculum, focus on academic content, not administrative details

Return ONLY valid JSON with this exact structure:
{
  "degreeType": "string or null",
  "programDuration": "string or null",
  "costPerCreditHour": "string or null",
  "totalTuition": "string or null",
  "deliveryMode": "string or null",
  "curriculumHighlights": "string or null"
}

=== WEBPAGE HTML ===
${textContent.substring(0, 80000)}`;
  }

  console.log(`[LLM] Sending prompt to OpenAI - User prompt length: ${userPrompt.length} chars`);

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: userPrompt
          }
        ],
        temperature: 0.2,
        max_tokens: 1000,
        response_format: { type: "json_object" }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenAI API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const responseText = data.choices[0]?.message?.content || '';

    console.log(`[LLM] Full raw response:`, responseText);
    console.log(`[LLM] Token usage:`, data.usage);

    // Parse JSON (OpenAI with response_format json_object should return valid JSON)
    let jsonText = responseText.trim();

    // Just in case, handle markdown code blocks
    const jsonMatch = responseText.match(/```json\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      jsonText = jsonMatch[1];
    } else {
      // Try to find JSON object in response
      const objectMatch = responseText.match(/\{[\s\S]*\}/);
      if (objectMatch) {
        jsonText = objectMatch[0];
      }
    }

    const extracted = JSON.parse(jsonText) as ExtractedProgramData;

    console.log(`[LLM] ✅ Successfully extracted data for ${institutionName}`);
    console.log(`[LLM] Extracted:`, {
      degreeType: extracted.degreeType || '❌ null',
      programDuration: extracted.programDuration || '❌ null',
      costPerCreditHour: extracted.costPerCreditHour || '❌ null',
      totalTuition: extracted.totalTuition || '❌ null',
      deliveryMode: extracted.deliveryMode || '❌ null',
      curriculumHighlights: extracted.curriculumHighlights ? '✅ found' : '❌ null'
    });

    return extracted;

  } catch (error) {
    console.error(`[LLM] ❌ Extraction failed for ${institutionName}:`, error);

    // Return null values if extraction fails
    return {
      degreeType: null,
      programDuration: null,
      costPerCreditHour: null,
      totalTuition: null,
      deliveryMode: null,
      curriculumHighlights: null
    };
  }
}

/**
 * Check if LLM extraction is available (API key configured)
 */
export function isLLMExtractionAvailable(): boolean {
  return !!process.env.OPENAI_API_KEY;
}
