/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from "react";
import { Header, type AppView } from "./components/Header";
import { SyllabusStudio } from "./components/SyllabusStudio";
import { ExamWorkspace } from "./components/ExamWorkspace";
import { ResultsView } from "./components/ResultsView";
import { SavedTestsView } from "./components/SavedTestsView";
import type {
  AnswerMap,
  DifficultyLevel,
  GeneratedExam,
  GradedExamReport,
  QuestionCounts,
  SavedExamRecord,
  SyllabusImageInput,
} from "./types/exam";

const STORAGE_KEY = "azeem_test_maker_history_v1";

function loadSavedRecords(): SavedExamRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedExamRecord[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>("studio");

  // Studio state
  const [syllabus, setSyllabus] = useState("");
  const [syllabusImages, setSyllabusImages] = useState<SyllabusImageInput[]>([]);
  const [customTitle, setCustomTitle] = useState("");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("standard");
  const [questionCounts, setQuestionCounts] = useState<QuestionCounts>({
    mcq: 5,
    fillBlank: 4,
    trueFalse: 4,
    shortAnswer: 2,
  });
  const [timedMode, setTimedMode] = useState(false);

  // Generation & grading async state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [isGrading, setIsGrading] = useState(false);
  const [gradingError, setGradingError] = useState<string | null>(null);

  // Active exam & results
  const [activeExam, setActiveExam] = useState<GeneratedExam | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [activeReport, setActiveReport] = useState<GradedExamReport | null>(null);

  // Saved history
  const [savedRecords, setSavedRecords] = useState<SavedExamRecord[]>(() =>
    loadSavedRecords()
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedRecords.slice(0, 25)));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [savedRecords]);

  const handleGenerateTest = async () => {
    setGenerateError(null);
    setIsGenerating(true);

    try {
      const response = await fetch("/api/generate-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          syllabus,
          images: syllabusImages.map(({ mimeType, dataBase64 }) => ({
            mimeType,
            dataBase64,
          })),
          customTitle,
          difficulty,
          questionCounts,
        }),
      });

      const data = (await response.json()) as {
        exam?: GeneratedExam;
        error?: string;
      };

      if (!response.ok || !data.exam) {
        throw new Error(data.error || "Unable to generate test. Please try again.");
      }

      const generated = data.exam;
      setActiveExam(generated);
      setAnswers({});
      setActiveReport(null);
      setGradingError(null);
      setSavedRecords((prev) => [{ exam: generated }, ...prev.filter((r) => r.exam.id !== generated.id)]);
      setActiveView("exam");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : "Something went wrong while generating your test."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAnswerChange = (
    questionId: string,
    value: string | number | boolean | null
  ) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleSubmitExam = async () => {
    if (!activeExam) return;
    setGradingError(null);
    setIsGrading(true);

    try {
      const response = await fetch("/api/grade-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exam: activeExam,
          answers,
        }),
      });

      const data = (await response.json()) as {
        report?: GradedExamReport;
        error?: string;
      };

      if (!response.ok || !data.report) {
        throw new Error(data.error || "Unable to grade your test. Please try again.");
      }

      const report = data.report;
      setActiveReport(report);
      setSavedRecords((prev) =>
        prev.map((rec) =>
          rec.exam.id === activeExam.id ? { ...rec, lastReport: report } : rec
        )
      );
      setActiveView("results");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setGradingError(
        err instanceof Error ? err.message : "Failed to grade your answers. Please try again."
      );
    } finally {
      setIsGrading(false);
    }
  };

  const handleRetake = () => {
    if (!activeExam) return;
    setAnswers({});
    setActiveReport(null);
    setGradingError(null);
    setActiveView("exam");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStartNewTest = () => {
    setGenerateError(null);
    setActiveView("studio");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLoadSavedExam = (record: SavedExamRecord, openResults: boolean) => {
    setActiveExam(record.exam);
    setAnswers({});
    setGradingError(null);
    if (openResults && record.lastReport) {
      setActiveReport(record.lastReport);
      setActiveView("results");
    } else {
      setActiveReport(null);
      setActiveView("exam");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteRecord = (examId: string) => {
    setSavedRecords((prev) => prev.filter((r) => r.exam.id !== examId));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        activeView={activeView}
        onNavigate={setActiveView}
        hasActiveExam={activeExam !== null}
        hasResults={activeReport !== null}
        savedCount={savedRecords.length}
        onStartNewTest={handleStartNewTest}
      />

      <div className="flex-1">
        {activeView === "studio" && (
          <SyllabusStudio
            syllabus={syllabus}
            onSyllabusChange={setSyllabus}
            images={syllabusImages}
            onImagesChange={setSyllabusImages}
            customTitle={customTitle}
            onCustomTitleChange={setCustomTitle}
            difficulty={difficulty}
            onDifficultyChange={setDifficulty}
            questionCounts={questionCounts}
            onQuestionCountsChange={setQuestionCounts}
            timedMode={timedMode}
            onTimedModeChange={setTimedMode}
            isGenerating={isGenerating}
            error={generateError}
            onGenerate={handleGenerateTest}
          />
        )}

        {activeView === "exam" && activeExam && (
          <ExamWorkspace
            exam={activeExam}
            answers={answers}
            onAnswerChange={handleAnswerChange}
            timedMode={timedMode}
            isGrading={isGrading}
            gradingError={gradingError}
            onSubmitExam={handleSubmitExam}
            onBackToStudio={() => setActiveView("studio")}
          />
        )}

        {activeView === "results" && activeExam && activeReport && (
          <ResultsView
            exam={activeExam}
            report={activeReport}
            onRetake={handleRetake}
            onNewTest={handleStartNewTest}
          />
        )}

        {activeView === "saved" && (
          <SavedTestsView
            records={savedRecords}
            onLoadExam={handleLoadSavedExam}
            onDeleteRecord={handleDeleteRecord}
            onCreateNew={handleStartNewTest}
          />
        )}
      </div>

      <footer className="no-print border-t border-slate-200 bg-white py-5 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>Azeem Test Maker</span>
          <span>Syllabus-to-Exam Assessment Studio</span>
        </div>
      </footer>
    </div>
  );
}
