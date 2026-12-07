import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  MinusCircle,
  RotateCcw,
  Printer,
  Plus,
} from "lucide-react";
import type { GeneratedExam, GradedExamReport, QuestionGradeResult } from "../types/exam";

interface ResultsViewProps {
  exam: GeneratedExam;
  report: GradedExamReport;
  onRetake: () => void;
  onNewTest: () => void;
}

function statusMeta(status: QuestionGradeResult["status"]) {
  switch (status) {
    case "correct":
      return {
        label: "Correct",
        textClass: "text-emerald-700",
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />,
      };
    case "partial":
      return {
        label: "Partial Credit",
        textClass: "text-amber-700",
        icon: <MinusCircle className="w-4 h-4 text-amber-600 shrink-0" />,
      };
    case "incorrect":
      return {
        label: "Incorrect",
        textClass: "text-red-700",
        icon: <XCircle className="w-4 h-4 text-red-600 shrink-0" />,
      };
    case "skipped":
      return {
        label: "Skipped",
        textClass: "text-slate-500",
        icon: <MinusCircle className="w-4 h-4 text-slate-400 shrink-0" />,
      };
  }
}

export const ResultsView: React.FC<ResultsViewProps> = ({
  exam,
  report,
  onRetake,
  onNewTest,
}) => {
  const [filter, setFilter] = useState<"all" | "missed" | "correct">("all");

  const filteredResults = useMemo(() => {
    if (filter === "missed") {
      return report.results.filter((r) => r.status !== "correct");
    }
    if (filter === "correct") {
      return report.results.filter((r) => r.status === "correct");
    }
    return report.results;
  }, [report.results, filter]);

  const questionMap = useMemo(() => {
    const map = new Map(exam.questions.map((q, i) => [q.id, { q, index: i + 1 }]));
    return map;
  }, [exam.questions]);

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Hero Percentage Scoreboard */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{exam.subject}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{exam.difficulty}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {report.answeredCount} / {report.totalQuestions} Answered
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {report.examTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {report.summaryFeedback}
            </p>
            <div className="no-print flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onRetake}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retake Test</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Results</span>
              </button>
              <button
                type="button"
                onClick={onNewTest}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Test</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-8 border-t lg:border-t-0 lg:border-l border-slate-100 pt-6 lg:pt-0 lg:pl-8 shrink-0">
            <div>
              <div className="text-xs font-medium text-slate-500 mb-1">Final Percentage</div>
              <div className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-slate-900 tabular-nums">
                {report.percentage}%
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs">
                {report.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-600" />
                )}
                <span className={report.passed ? "text-emerald-700 font-semibold" : "text-red-700 font-semibold"}>
                  {report.passed ? "Passed" : "Needs Review"}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-mono font-semibold text-slate-700">
                  Grade {report.gradeLetter}
                </span>
              </div>
            </div>

            <div className="space-y-3 font-mono text-xs tabular-nums">
              <div>
                <div className="text-slate-400">Total Marks</div>
                <div className="text-lg font-semibold text-slate-900">
                  {report.totalScore} / {report.maxScore}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Correct Items</div>
                <div className="text-lg font-semibold text-slate-900">
                  {report.results.filter((r) => r.status === "correct").length} /{" "}
                  {report.totalQuestions}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section & Topic Breakdown */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Breakdown by Question Type
          </h2>
          <div className="space-y-3.5">
            {report.sectionSummaries.map((sec) => (
              <div key={sec.type} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">{sec.label}</span>
                  <span className="font-mono text-slate-600 tabular-nums">
                    {sec.earnedMarks}/{sec.maxMarks} marks ({sec.percentage}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-700"
                    style={{ width: `${sec.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Mastery by Syllabus Topic
          </h2>
          <div className="space-y-3.5">
            {report.topicSummaries.map((t) => (
              <div key={t.topic} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-4">
                  <span className="font-medium text-slate-700 truncate">{t.topic}</span>
                  <span className="font-mono text-slate-600 tabular-nums shrink-0">
                    {t.earnedMarks}/{t.maxMarks} ({t.percentage}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${
                      t.percentage >= 70
                        ? "bg-emerald-600"
                        : t.percentage >= 50
                        ? "bg-amber-500"
                        : "bg-red-600"
                    }`}
                    style={{ width: `${t.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Question-by-Question Review */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Answer Review & Feedback
          </h2>
          <div className="no-print flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === "all" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              All ({report.results.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("missed")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === "missed" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              Needs Review ({report.results.filter((r) => r.status !== "correct").length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("correct")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === "correct" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              Correct ({report.results.filter((r) => r.status === "correct").length})
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {filteredResults.map((res) => {
            const entry = questionMap.get(res.questionId);
            if (!entry) return null;
            const { q, index } = entry;
            const meta = statusMeta(res.status);

            const promptText =
              q.type === "fill_blank"
                ? `${q.promptBefore} [____] ${q.promptAfter}`
                : q.type === "true_false"
                ? q.statement
                : q.question;

            return (
              <article
                key={res.questionId}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-500">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      Q{String(index).padStart(2, "0")}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{res.topic}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`inline-flex items-center gap-1.5 font-medium ${meta.textClass}`}>
                      {meta.icon}
                      <span>{meta.label}</span>
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-mono font-semibold text-slate-700 tabular-nums">
                      {res.earnedMarks} / {res.maxMarks} marks
                    </span>
                  </div>
                </div>

                <p className="text-base font-medium text-slate-900 leading-relaxed">
                  {promptText}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 text-sm">
                  <div className="p-3.5 rounded-lg bg-slate-50">
                    <div className="text-xs font-medium text-slate-500 mb-1">Your Answer</div>
                    <div className="text-slate-900">{res.userAnswerDisplay}</div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50">
                    <div className="text-xs font-medium text-slate-500 mb-1">
                      {q.type === "short_answer" ? "Model Answer" : "Correct Answer"}
                    </div>
                    <div className="text-slate-900">{res.correctAnswerDisplay}</div>
                  </div>
                </div>

                {res.feedback && (
                  <p className="text-xs text-slate-600 leading-relaxed pt-1 border-t border-slate-100">
                    {res.feedback}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
};
