import React from "react";

export type AppView = "studio" | "exam" | "results" | "saved";

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  hasActiveExam: boolean;
  hasResults: boolean;
  savedCount: number;
  onStartNewTest: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigate,
  hasActiveExam,
  hasResults,
  savedCount,
  onStartNewTest,
}) => {
  const navBtnClass = (view: AppView, disabled = false) => {
    const isActive = activeView === view;
    if (disabled) {
      return "text-sm font-medium text-slate-300 cursor-not-allowed whitespace-nowrap shrink-0 py-1";
    }
    return `text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
      isActive
        ? "text-blue-700 border-blue-700"
        : "text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300"
    }`;
  };

  return (
    <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onNavigate("studio")}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          Azeem Test Maker
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6"
        >
          <button
            type="button"
            onClick={() => onNavigate("studio")}
            className={navBtnClass("studio")}
          >
            Syllabus Studio
          </button>
          <button
            type="button"
            disabled={!hasActiveExam}
            onClick={() => hasActiveExam && onNavigate("exam")}
            className={navBtnClass("exam", !hasActiveExam)}
          >
            Active Exam
          </button>
          <button
            type="button"
            disabled={!hasResults}
            onClick={() => hasResults && onNavigate("results")}
            className={navBtnClass("results", !hasResults)}
          >
            Results
          </button>
          <button
            type="button"
            onClick={() => onNavigate("saved")}
            className={navBtnClass("saved")}
          >
            Saved Tests ({savedCount})
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onStartNewTest}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            New Test
          </button>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <div className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-4 overflow-x-auto">
        <button
          type="button"
          onClick={() => onNavigate("studio")}
          className={navBtnClass("studio")}
        >
          Syllabus
        </button>
        <button
          type="button"
          disabled={!hasActiveExam}
          onClick={() => hasActiveExam && onNavigate("exam")}
          className={navBtnClass("exam", !hasActiveExam)}
        >
          Exam
        </button>
        <button
          type="button"
          disabled={!hasResults}
          onClick={() => hasResults && onNavigate("results")}
          className={navBtnClass("results", !hasResults)}
        >
          Results
        </button>
        <button
          type="button"
          onClick={() => onNavigate("saved")}
          className={navBtnClass("saved")}
        >
          Saved ({savedCount})
        </button>
      </div>
    </header>
  );
};
