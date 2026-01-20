"use client";

import { useState } from "react";

type AIReportMetrics = {
  avgTuition: number | null;
  totalCompetitors: number;
  onlineCount: number;
  hybridCount: number;
};



type AISections = {
  raw: string;
  quickSummary?: string; // still parsed, not shown
  whyCompetitors?: string;
  whyVandy?: string;
  keyDiffs?: string;
  comparison?: string; // unused now, but harmless
};

export default function AIReportView() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<AIReportMetrics | null>(null);
  const [sections, setSections] = useState<AISections | null>(null);
 
  // -------- Download PDF (Phase 3 card) ----------
  const downloadPDF = async () => {
    const element = document.querySelector(
      ".ai-report-card"
    ) as HTMLElement | null;

    if (!element) {
      alert("Report is not ready yet");
      return;
    }

    // Dynamically import to keep bundle size smaller
    const html2canvas = (await import("html2canvas")).default;
    const { jsPDF } = await import("jspdf");

    const canvas = await html2canvas(element, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");

    const pdf = new jsPDF("p", "mm", "a4");
    const imgProps = pdf.getImageProperties(imgData);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

    pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
    pdf.save("AI_Competitor_Report.pdf");
  };

  // -------- Generate AI Report ----------
  const generateReport = async () => {
    setLoading(true);
    setError(null);
    setSections(null);

    try {
      const res = await fetch("/api/protected/ai-report", { method: "POST" });
      const data = await res.json();
      console.log("[AI REPORT] Response:", data);

      if (!data.success) {
        setError(data.error ?? "Unknown error from AI report API");
        return;
      }

      const analysisText: string = data.analysis || "";
      setMetrics(data.metrics || null);
      setSections(parseAnalysis(analysisText));
      
    } catch (e: any) {
      setError(e?.message ?? "Network error");
    } finally {
      setLoading(false);
    }
  };

  const hasMainSections =
    sections &&
    (sections.whyCompetitors || sections.whyVandy || sections.keyDiffs);

  return (
    <div className="view-card ai-report-card">
      <div className="view-card__header">
        <h2 className="view-card__title">Phase 3: AI Competitor Report</h2>
        <div className="view-card__actions">
          <button
            className="small-btn primary"
            onClick={generateReport}
            disabled={loading}
          >
            {loading ? "Generating..." : "Generate AI Report"}
          </button>
          <button
            className="small-btn"
            onClick={downloadPDF}
            disabled={!sections && !metrics}
          >
            Download PDF
          </button>
        </div>
      </div>

      <div className="view-card__content">
        {error && (
          <div className="ai-error-banner">
            <strong>Error:</strong> {error}
          </div>
        )}

        {!sections && !metrics && !loading && (
          <p>
            Click <strong>“Generate AI Report”</strong> to create an AI-based
            analysis using the merged data from Phases 1 &amp; 2.
          </p>
        )}

        {/* ---------- QUICK METRICS SUMMARY (heading + tiles) ---------- */}
        {metrics && (
          <>
            <div className="ai-heading">Quick Metrics Summary</div>
            <div className="ai-metrics-grid">
              <MetricCard
                label="Average Competitor Tuition"
                value={
                  metrics.avgTuition
                    ? `$${metrics.avgTuition.toLocaleString()}`
                    : "Not available"
                }
                caption="Based on scraped tuition values"
              />
              <MetricCard
                label="Online Options"
                value={`${metrics.onlineCount} of ${metrics.totalCompetitors}`}
                caption="Programs with online delivery"
              />
              <MetricCard
                label="Hybrid Options"
                value={`${metrics.hybridCount} of ${metrics.totalCompetitors}`}
                caption="Programs listed as hybrid"
              />
              <MetricCard
                label="Total Competitors"
                value={`${metrics.totalCompetitors}`}
                caption="Programs included in this report"
              />
            </div>
          </>
        )}

        {/* ---------- AI-GENERATED ANALYSIS (heading + 3 cards) ---------- */}
        {hasMainSections && sections && (
          <div className="ai-sections">
            <div className="ai-heading" style={{ marginTop: "1.1rem" }}>
              AI-Generated Analysis
            </div>

            <div className="ai-analysis-row">
              {sections.whyCompetitors && (
                <SectionCard title="Why students might choose competitors">
                  <BulletList text={sections.whyCompetitors} />
                </SectionCard>
              )}

              {sections.whyVandy && (
                <SectionCard title="Why students might choose Vanderbilt">
                  <BulletList text={sections.whyVandy} />
                </SectionCard>
              )}

              {sections.keyDiffs && (
                <SectionCard title="Key program differences">
                  <BulletList text={sections.keyDiffs} />
                </SectionCard>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- small components ---------- */

function MetricCard({
  label,
  value,
  caption,
}: {
  label: string;
  value: string;
  caption?: string;
}) {
  return (
    <div className="ai-metric-card">
      <div className="ai-metric-label">{label}</div>
      <div className="ai-metric-value">{value}</div>
      {caption && <div className="ai-metric-caption">{caption}</div>}
    </div>
  );
}

function SectionCard({
  title,
  children,
  showAIPill = true,
}: {
  title: string;
  children: React.ReactNode;
  showAIPill?: boolean;
}) {
  return (
    <div className="ai-section-card">
      <div className="ai-section-card-header">
        <h3 className="ai-section-title">{title}</h3>
        {showAIPill && <span className="ai-pill">AI</span>}
      </div>
      {children}
    </div>
  );
}

/* ---------- bullet list component ---------- */

function BulletList({ text }: { text?: string }) {
  if (!text) return null;
  // Split by line or bullet, fallback to single paragraph
  const items = text
    .split(/\n|•|- /)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return (
    <ul className="ai-bullet-list">
      {items.map((item, idx) => (
        <li key={idx}>{item}</li>
      ))}
    </ul>
  );
}

/* ---------- parser: same as before, but quickSummary just ignored in UI ---------- */

function parseAnalysis(text: string): AISections {
  const markers = [
    {
      key: "quickSummary",
      patterns: ["1. **Quick Metrics Summary**", "**Quick Metrics Summary**"],
    },
    {
      key: "whyCompetitors",
      patterns: [
        "2. **Why students might choose competitors**",
        "**Why students might choose competitors**",
      ],
    },
    {
      key: "whyVandy",
      patterns: [
        "3. **Why students might choose Vanderbilt**",
        "**Why students might choose Vanderbilt**",
      ],
    },
    {
      key: "keyDiffs",
      patterns: [
        "4. **Key program differences**",
        "**Key program differences**",
      ],
    },
  ] as const;

  type MarkerPos = { key: string; index: number; label: string };

  const found: MarkerPos[] = [];

  for (const m of markers) {
    let bestIndex = -1;
    let bestLabel = "";
    for (const p of m.patterns) {
      const idx = text.indexOf(p);
      if (idx !== -1 && (bestIndex === -1 || idx < bestIndex)) {
        bestIndex = idx;
        bestLabel = p;
      }
    }
    if (bestIndex !== -1) {
      found.push({ key: m.key, index: bestIndex, label: bestLabel });
    }
  }

  if (found.length === 0) {
    return { raw: text };
  }

  found.sort((a, b) => a.index - b.index);

  const result: AISections = { raw: text };

  for (let i = 0; i < found.length; i++) {
    const current = found[i];
    const next = found[i + 1];
    const start = current.index + current.label.length;
    const end = next ? next.index : text.length;
    const sectionText = text.slice(start, end).trim();

    (result as any)[current.key] = sectionText;
  }

  return result;
}
