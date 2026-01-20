"use client";
import { useState } from "react";

interface MergedCompetitor {
  Program: string;
  cip_codes_used: string;
  Institution: string;
  app_percentile: string;
  admissibility_percentile: string;
  win_percentile: string;
  overall_percentile: string;

  institutionOfficial: string | null;
  collegeName: string | null;
  programOfficialName: string | null;
  degreeType: string | null;
  programDuration: string | null;
  costPerCreditHour: string | null;
  totalTuition: string | null;
  totalCredits: string | null;
  deliveryMode: string | null;
  curriculumHighlights: string | null;

  accreditation: string | null;
  programSourceUrl: string | null;
  tuitionSourceUrl: string | null;
  lastScraped: string | null;
}

export default function ExternalDataView() {
  const [competitorData, setCompetitorData] = useState<MergedCompetitor[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastFetch, setLastFetch] = useState<string | null>(null);

  const fetchExternalData = async () => {
    console.log("[FRONTEND] Starting fetch external data...");
    setLoading(true);

    try {
      const response = await fetch("/api/protected/externaldata", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const result = await response.json();
      console.log("[FRONTEND] Response result:", result);

      if (result.success) {
        const normalizedRows = (result.rows || []).map((r: any) => ({
          ...r,
          programSourceUrl: r.programSourceUrl ?? r.program_source_url ?? null,
          tuitionSourceUrl: r.tuitionSourceUrl ?? r.tuition_source_url ?? null,
        }));

        setCompetitorData(normalizedRows);
        setLastFetch(result.lastScraped || result.summary?.generatedAt || null);
      } else {
        alert(`Error: ${result.error}`);
      }
    } catch (error: any) {
      alert(`Network error: ${error?.message || "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  const exportCsv = () => {
    const header = [
      "Institution",
      "College",
      "Program",
      "Degree Type",
      "Duration",
      "Delivery Mode",
      "Cost per Credit",
      "Total Tuition",
      "Total Credits",
      "Curriculum Highlights",
      "Program Source URL",
      "Tuition Source URL",
    ];

    const lines = [header.join(",")].concat(
      competitorData.map((r) =>
        [
          csv(r.Institution),
          csv(r.collegeName || ""),
          csv(r.programOfficialName || r.Program || ""),
          csv(r.degreeType || ""),
          csv(r.programDuration || ""),
          csv(r.deliveryMode || ""),
          csv(r.costPerCreditHour || ""),
          csv(r.totalTuition || ""),
          csv(r.totalCredits || ""),
          csv(r.curriculumHighlights || ""),
          csv(r.programSourceUrl || ""),
          csv(r.tuitionSourceUrl || ""),
        ].join(",")
      )
    );

    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "external_competitor_data.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="external-data-view">
      <div className="view-card">
        <div className="view-card__header">
          <h2 className="view-card__title">Phase 2: External Data Integration</h2>
          <div className="view-card__actions">
            <button
              className="small-btn primary"
              onClick={fetchExternalData}
              disabled={loading}
            >
              {loading ? "Fetching..." : "Fetch External Data"}
            </button>
            <button className="small-btn">Save Merged Data</button>
            <button className="small-btn" onClick={exportCsv}>
              Export CSV
            </button>
          </div>
        </div>

        {lastFetch && (
          <div className="last-updated">
            Last updated: {new Date(lastFetch).toLocaleString()}
          </div>
        )}

        <div className="view-card__content">
          <div className="container">
            <div className="card">
              <div className="card-head">
                <h3 className="card-title">Merged Competitor Analysis</h3>
              </div>

              <div className="card-body" style={{ paddingTop: 0 }}>
                <div className="table-scroll">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Institution</th>
                        <th>College</th>
                        <th>Program</th>
                        <th>Degree Type</th>
                        <th>Duration</th>
                        <th>Delivery Mode</th>
                        <th>Cost per Credit / Total Tuition</th>
                        
                        <th>Total Credits</th>
                        <th>Curriculum Highlights</th>
                      </tr>
                    </thead>

                    <tbody>
                      {competitorData.length > 0 ? (
                        competitorData.map((row, i) => (
                          <tr key={i}>
                            <td><strong>{row.Institution}</strong></td>
                            <td>{row.collegeName || "-"}</td>

                            {/* ✅ Program + links */}
                            <td>
                              <div className="program-name">
                                {row.programOfficialName || row.Program || "-"}
                              </div>

                              <div className="program-links">
                                {row.programSourceUrl && (
                                  <a
                                    href={row.programSourceUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="source-link"
                                  >
                                    Program source
                                  </a>
                                )}
                                {row.tuitionSourceUrl && (
                                  <a
                                    href={row.tuitionSourceUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="source-link"
                                  >
                                    Tuition source
                                  </a>
                                )}
                              </div>
                            </td>

                            <td>{row.degreeType || "-"}</td>
                            <td>{row.programDuration || "-"}</td>
                            <td>{row.deliveryMode || "-"}</td>
                            <td>{row.costPerCreditHour || "-"} / {row.totalTuition || "-"}</td>
                            
                            <td>{row.totalCredits || "-"}</td>
                            <td className="highlights-cell">
                              {row.curriculumHighlights || "-"}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={10} style={{ textAlign: "center", padding: "2rem" }}>
                            {loading
                              ? "Loading competitors..."
                              : 'Click "Fetch External Data" to load competitor information'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function csv(v: string) {
  return /[,"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}
