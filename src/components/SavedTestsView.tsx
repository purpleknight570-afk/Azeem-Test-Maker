import React from "react";
import { Play, Trash2, BarChart3, BookOpen } from "lucide-react";
import type { SavedExamRecord } from "../types/exam";

interface SavedTestsViewProps {
  records: SavedExamRecord[];
  onLoadExam: (record: SavedExamRecord, openResults: boolean) => void;
  onDeleteRecord: (examId: string) => void;
  onCreateNew: () => void;
}

export const SavedTestsView: React.FC<SavedTestsViewProps> = ({
  records,
  onLoadExam,
  onDeleteRecord,
  onCreateNew,
}) => {
  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Saved Tests
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Revisit or retake tests generated from your syllabi.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="px-4 py-2.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors self-start whitespace-nowrap shrink-0"
        >
          Create New Test
        </button>
      </div>

      {records.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <BookOpen className="w-5 h-5" />
          </div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            No saved tests yet
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Generate your first test in the Syllabus Studio and it will automatically appear here
            for easy retakes and score tracking.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {records.map((rec) => {
            const dateStr = new Date(rec.exam.createdAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            });
            return (
              <article
                key={rec.exam.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{rec.exam.subject}</span>
                    <span className="font-mono tabular-nums">{dateStr}</span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    {rec.exam.examTitle}
                  </h2>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {rec.exam.syllabusPreview}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-mono tabular-nums pt-1">
                    <span>{rec.exam.questions.length} Questions</span>
                    <span aria-hidden="true">·</span>
                    <span>{rec.exam.totalMarks} Marks</span>
                    {rec.lastReport && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-blue-700">
                          Last Score: {rec.lastReport.percentage}% ({rec.lastReport.gradeLetter})
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onLoadExam(rec, false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{rec.lastReport ? "Retake" : "Take Test"}</span>
                    </button>
                    {rec.lastReport && (
                      <button
                        type="button"
                        onClick={() => onLoadExam(rec, true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>View Results</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label={`Delete ${rec.exam.examTitle}`}
                    onClick={() => onDeleteRecord(rec.exam.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};
