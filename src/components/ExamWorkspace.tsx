import React, { useEffect, useMemo, useState } from "react";
import { Check, Clock, Loader2, Pause, Play, AlertCircle } from "lucide-react";
import type { AnswerMap, ExamQuestion, GeneratedExam, QuestionType } from "../types/exam";

interface ExamWorkspaceProps {
  exam: GeneratedExam;
  answers: AnswerMap;
  onAnswerChange: (questionId: string, value: string | number | boolean | null) => void;
  timedMode: boolean;
  isGrading: boolean;
  gradingError: string | null;
  onSubmitExam: () => void;
  onBackToStudio: () => void;
}

function isQuestionAnswered(q: ExamQuestion, val: string | number | boolean | null | undefined): boolean {
  if (q.type === "mcq") return typeof val === "number" && val >= 0;
  if (q.type === "true_false") return typeof val === "boolean";
  return typeof val === "string" && val.trim().length > 0;
}

function questionTypeLabel(type: QuestionType): string {
  switch (type) {
    case "mcq":
      return "Multiple Choice";
    case "fill_blank":
      return "Fill in the Blank";
    case "true_false":
      return "True or False";
    case "short_answer":
      return "Short Answer";
  }
}

export const ExamWorkspace: React.FC<ExamWorkspaceProps> = ({
  exam,
  answers,
  onAnswerChange,
  timedMode,
  isGrading,
  gradingError,
  onSubmitExam,
  onBackToStudio,
}) => {
  const [sectionFilter, setSectionFilter] = useState<"all" | QuestionType>("all");
  const [confirmIncomplete, setConfirmIncomplete] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(exam.estimatedMinutes * 60);
  const [timerPaused, setTimerPaused] = useState(false);

  useEffect(() => {
    setSecondsLeft(exam.estimatedMinutes * 60);
    setTimerPaused(false);
    setConfirmIncomplete(false);
    setSectionFilter("all");
  }, [exam.id, exam.estimatedMinutes]);

  useEffect(() => {
    if (!timedMode || timerPaused || isGrading) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timedMode, timerPaused, isGrading]);

  const answeredCount = useMemo(
    () => exam.questions.filter((q) => isQuestionAnswered(q, answers[q.id])).length,
    [exam.questions, answers]
  );

  const unansweredCount = exam.questions.length - answeredCount;
  const progressPercent = Math.round((answeredCount / Math.max(1, exam.questions.length)) * 100);

  const availableSections = useMemo(() => {
    const types: QuestionType[] = ["mcq", "fill_blank", "true_false", "short_answer"];
    return types.filter((t) => exam.questions.some((q) => q.type === t));
  }, [exam.questions]);

  const visibleQuestions = useMemo(() => {
    if (sectionFilter === "all") return exam.questions;
    return exam.questions.filter((q) => q.type === sectionFilter);
  }, [exam.questions, sectionFilter]);

  const indexMap = useMemo(() => {
    const map = new Map<string, number>();
    exam.questions.forEach((q, idx) => map.set(q.id, idx + 1));
    return map;
  }, [exam.questions]);

  const handleDoneClick = () => {
    if (unansweredCount > 0 && !confirmIncomplete) {
      setConfirmIncomplete(true);
      return;
    }
    setConfirmIncomplete(false);
    onSubmitExam();
  };

  const scrollToQuestion = (id: string) => {
    setSectionFilter("all");
    window.setTimeout(() => {
      const el = document.getElementById(`question-${id}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 30);
  };

  const formatTime = (totalSecs: number) => {
    const m = Math.floor(totalSecs / 60);
    const s = totalSecs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Exam Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{exam.subject}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{exam.difficulty}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{exam.questions.length} Questions</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{exam.totalMarks} Total Marks</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {exam.examTitle}
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl">{exam.instructions}</p>
          </div>

          <button
            type="button"
            onClick={onBackToStudio}
            className="self-start md:self-center px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Edit Syllabus
          </button>
        </div>

        {/* Section Filter Tabs */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setSectionFilter("all")}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              sectionFilter === "all"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            All Sections ({exam.questions.length})
          </button>
          {availableSections.map((type) => {
            const count = exam.questions.filter((q) => q.type === type).length;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setSectionFilter(type)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  sectionFilter === type
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {questionTypeLabel(type)} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Questions List */}
        <div className="lg:col-span-8 space-y-5">
          {visibleQuestions.map((q) => {
            const qNum = indexMap.get(q.id) ?? 1;
            const currentAns = answers[q.id];
            const answered = isQuestionAnswered(q, currentAns);

            return (
              <article
                key={q.id}
                id={`question-${q.id}`}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      Q{String(qNum).padStart(2, "0")}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{questionTypeLabel(q.type)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{q.topic}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span>
                      {q.marks} {q.marks === 1 ? "mark" : "marks"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={answered ? "text-emerald-700 font-medium" : "text-slate-400"}>
                      {answered ? "Answered" : "Unanswered"}
                    </span>
                  </div>
                </div>

                {/* Multiple Choice */}
                {q.type === "mcq" && (
                  <div className="space-y-3">
                    <h2 className="text-base font-medium text-slate-900 leading-relaxed">
                      {q.question}
                    </h2>
                    <div className="space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const isSelected = currentAns === optIdx;
                        const letter = String.fromCharCode(65 + optIdx);
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={isGrading}
                            onClick={() => onAnswerChange(q.id, optIdx)}
                            className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition-colors flex items-center gap-3 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                              isSelected
                                ? "border-blue-600 bg-blue-50/70 text-slate-950 font-medium"
                                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-md flex items-center justify-center font-mono text-xs shrink-0 border ${
                                isSelected
                                  ? "bg-blue-700 text-white border-blue-700"
                                  : "bg-slate-50 text-slate-600 border-slate-200"
                              }`}
                            >
                              {letter}
                            </span>
                            <span className="flex-1">{opt}</span>
                            {isSelected && <Check className="w-4 h-4 text-blue-700 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Fill in the Blank */}
                {q.type === "fill_blank" && (
                  <div className="space-y-3">
                    <div className="text-base text-slate-900 leading-loose">
                      <span>{q.promptBefore} </span>
                      <input
                        type="text"
                        disabled={isGrading}
                        value={typeof currentAns === "string" ? currentAns : ""}
                        onChange={(e) => onAnswerChange(q.id, e.target.value)}
                        placeholder="Type answer here"
                        aria-label={`Blank answer for question ${qNum}`}
                        className="inline-block w-52 sm:w-64 mx-1 px-3 py-1 text-sm font-medium text-blue-900 bg-slate-50 border-b-2 border-slate-400 rounded-t-md focus:outline-none focus:bg-blue-50/50 focus:border-blue-700 transition-colors"
                      />
                      <span> {q.promptAfter}</span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Type the missing word or phrase directly into the blank above.
                    </p>
                  </div>
                )}

                {/* True / False */}
                {q.type === "true_false" && (
                  <div className="space-y-3">
                    <h2 className="text-base font-medium text-slate-900 leading-relaxed">
                      {q.statement}
                    </h2>
                    <div className="grid grid-cols-2 gap-3 max-w-sm">
                      {[true, false].map((val) => {
                        const isSelected = currentAns === val;
                        return (
                          <button
                            key={String(val)}
                            type="button"
                            disabled={isGrading}
                            onClick={() => onAnswerChange(q.id, val)}
                            className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-colors min-h-[44px] flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                              isSelected
                                ? "border-blue-600 bg-blue-50/80 text-blue-900"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            {isSelected && <Check className="w-4 h-4 text-blue-700" />}
                            <span>{val ? "True" : "False"}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Short Answer */}
                {q.type === "short_answer" && (
                  <div className="space-y-3">
                    <h2 className="text-base font-medium text-slate-900 leading-relaxed">
                      {q.question}
                    </h2>
                    <div>
                      <textarea
                        rows={4}
                        disabled={isGrading}
                        value={typeof currentAns === "string" ? currentAns : ""}
                        onChange={(e) => onAnswerChange(q.id, e.target.value)}
                        placeholder="Type your response here..."
                        aria-label={`Short answer for question ${qNum}`}
                        className="w-full px-3.5 py-2.5 text-sm leading-relaxed bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors resize-y"
                      />
                      <div className="mt-1 flex justify-end font-mono text-xs text-slate-400 tabular-nums">
                        {typeof currentAns === "string" && currentAns.trim()
                          ? `${currentAns.trim().split(/\s+/).length} words`
                          : "0 words"}
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}

          {/* Bottom Done Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Finished answering?
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                {answeredCount} of {exam.questions.length} questions answered
              </div>
            </div>
            <button
              type="button"
              disabled={isGrading}
              onClick={handleDoneClick}
              className="px-6 py-3 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:bg-slate-400 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              {isGrading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Calculating Percentage...</span>
                </>
              ) : (
                <span>Done — Submit Test</span>
              )}
            </button>
          </div>
        </div>

        {/* Sticky Sidebar Navigator & Done Panel */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            {timedMode && (
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-500" />
                  <span
                    className={`font-mono text-lg font-semibold tabular-nums ${
                      secondsLeft < 60 ? "text-red-600" : "text-slate-900"
                    }`}
                  >
                    {formatTime(secondsLeft)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTimerPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
                >
                  {timerPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Completion</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {answeredCount} / {exam.questions.length} ({progressPercent}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-700 transition-all duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Question Navigator</span>
                <span>Answered / Open</span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {exam.questions.map((q, idx) => {
                  const answered = isQuestionAnswered(q, answers[q.id]);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => scrollToQuestion(q.id)}
                      className={`h-10 rounded-lg font-mono text-xs font-medium tabular-nums border transition-colors ${
                        answered
                          ? "bg-blue-700 text-white border-blue-700 hover:bg-blue-800"
                          : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                      }`}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </button>
                  );
                })}
              </div>
            </div>

            {gradingError && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{gradingError}</span>
              </div>
            )}

            {confirmIncomplete && unansweredCount > 0 ? (
              <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 space-y-3">
                <p className="text-xs text-amber-900 leading-relaxed">
                  You still have{" "}
                  <span className="font-semibold font-mono tabular-nums">
                    {unansweredCount}
                  </span>{" "}
                  unanswered {unansweredCount === 1 ? "question" : "questions"}. Submit now and
                  calculate your percentage?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isGrading}
                    onClick={() => {
                      setConfirmIncomplete(false);
                      onSubmitExam();
                    }}
                    className="flex-1 py-2 px-3 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors"
                  >
                    Submit Now
                  </button>
                  <button
                    type="button"
                    disabled={isGrading}
                    onClick={() => setConfirmIncomplete(false)}
                    className="flex-1 py-2 px-3 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors"
                  >
                    Keep Answering
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={isGrading}
                onClick={handleDoneClick}
                className="w-full py-3 px-4 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:bg-slate-400 transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                {isGrading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Grading Test...</span>
                  </>
                ) : (
                  <span>Done — Calculate Percentage</span>
                )}
              </button>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
};
