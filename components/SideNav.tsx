"use client";
import { useState } from "react";

export type ViewMode = "internal" | "external";

export default function SideNav({
  currentView,
  onViewChange,
}: {
  currentView: ViewMode;
  onViewChange: (v: ViewMode) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Burger menu button - only visible when sidebar is closed */}
      {!isOpen && (
        <button
          className="burger-menu"
          onClick={() => setIsOpen(true)}
          aria-label="Open sidebar"
        >
          <div className="burger-icon">
            <span></span>
            <span></span>
            <span></span>
          </div>
        </button>
      )}

      <aside className={`side-nav ${isOpen ? "open" : ""}`}>
        {/* Close button in top right corner */}
        <button
          className="close-sidebar-btn"
          onClick={() => setIsOpen(false)}
          aria-label="Close sidebar"
        >
          ✕
        </button>

        {/* Internal CSV card */}
        <button
          className={`side-card ${currentView === "internal" ? "active" : ""}`}
          onClick={() => onViewChange("internal")}
        >
          <div className="side-card-icon">📊</div>
          <div className="side-card-body">
            <div className="side-card-title">Internal CSV</div>
            <div className="side-card-desc">
              Phase 1: Analyze internal competitor data
            </div>
          </div>
        </button>

        {/* External Web Data card */}
        <button
          className={`side-card ${currentView === "external" ? "active" : ""}`}
          onClick={() => onViewChange("external")}
        >
          <div className="side-card-icon">🌐</div>
          <div className="side-card-body">
            <div className="side-card-title">External Web Data</div>
            <div className="side-card-desc">
              Phase 2: Integrated external data analysis
            </div>
          </div>
        </button>
      </aside>
    </>
  );
}
