import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FileUp,
  ImagePlus,
  Crop,
  Trash2,
  Loader2,
  Minus,
  Plus,
  AlertCircle,
} from "lucide-react";
import type {
  DifficultyLevel,
  QuestionCounts,
  SyllabusImageInput,
} from "../types/exam";
import { SAMPLE_SYLLABI } from "../data/sampleSyllabi";
import {
  buildDataUrl,
  fileToSyllabusImage,
  formatBytes,
} from "../utils/imageUtils";
import { ImageCropModal } from "./ImageCropModal";

const MAX_IMAGES = 5;

interface SyllabusStudioProps {
  syllabus: string;
  onSyllabusChange: (value: string) => void;
  images: SyllabusImageInput[];
  onImagesChange: (images: SyllabusImageInput[]) => void;
  customTitle: string;
  onCustomTitleChange: (value: string) => void;
  difficulty: DifficultyLevel;
  onDifficultyChange: (level: DifficultyLevel) => void;
  questionCounts: QuestionCounts;
  onQuestionCountsChange: (counts: QuestionCounts) => void;
  timedMode: boolean;
  onTimedModeChange: (timed: boolean) => void;
  isGenerating: boolean;
  error: string | null;
  onGenerate: () => void;
}

export const SyllabusStudio: React.FC<SyllabusStudioProps> = ({
  syllabus,
  onSyllabusChange,
  images,
  onImagesChange,
  customTitle,
  onCustomTitleChange,
  difficulty,
  onDifficultyChange,
  questionCounts,
  onQuestionCountsChange,
  timedMode,
  onTimedModeChange,
  isGenerating,
  error,
  onGenerate,
}) => {
  const textFileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [imageNotice, setImageNotice] = useState<string | null>(null);
  const [croppingImageId, setCroppingImageId] = useState<string | null>(null);

  const totalQuestions =
    questionCounts.mcq +
    questionCounts.fillBlank +
    questionCounts.trueFalse +
    questionCounts.shortAnswer;

  const estimatedMarks =
    questionCounts.mcq +
    questionCounts.fillBlank +
    questionCounts.trueFalse +
    questionCounts.shortAnswer * 2;

  const estimatedMinutes = Math.max(5, Math.round(totalQuestions * 1.5));

  const hasValidInput = syllabus.trim().length >= 10 || images.length > 0;

  const addImageFiles = useCallback(
    async (files: File[]) => {
      setImageNotice(null);
      const imageFiles = files.filter((f) => f.type.startsWith("image/"));
      if (imageFiles.length === 0) return;

      const remainingSlots = MAX_IMAGES - images.length;
      if (remainingSlots <= 0) {
        setImageNotice(`Maximum ${MAX_IMAGES} screenshots/images can be attached per test.`);
        return;
      }

      const slice = imageFiles.slice(0, remainingSlots);
      if (imageFiles.length > remainingSlots) {
        setImageNotice(
          `Only ${remainingSlots} more image(s) added (maximum ${MAX_IMAGES} per test).`
        );
      }

      try {
        const converted = await Promise.all(slice.map((f) => fileToSyllabusImage(f)));
        onImagesChange([...images, ...converted]);
      } catch (err) {
        setImageNotice(
          err instanceof Error ? err.message : "Could not process one of the selected images."
        );
      }
    },
    [images, onImagesChange]
  );

  // Support pasting screenshots directly with Ctrl+V / Cmd+V
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (croppingImageId) return;
      const items = Array.from(e.clipboardData?.items ?? []);
      const pastedImages: File[] = [];
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            const stampedName = `Pasted-Screenshot-${new Date()
              .toTimeString()
              .slice(0, 8)
              .replace(/:/g, "")}.png`;
            pastedImages.push(new File([file], stampedName, { type: file.type }));
          }
        }
      }
      if (pastedImages.length > 0) {
        e.preventDefault();
        void addImageFiles(pastedImages);
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [addImageFiles, croppingImageId]);

  const updateCount = (key: keyof QuestionCounts, delta: number, max: number) => {
    const next = Math.max(0, Math.min(max, questionCounts[key] + delta));
    onQuestionCountsChange({ ...questionCounts, [key]: next });
  };

  const applyPack = (pack: "quick" | "balanced" | "full") => {
    if (pack === "quick") {
      onQuestionCountsChange({ mcq: 3, fillBlank: 2, trueFalse: 2, shortAnswer: 1 });
    } else if (pack === "balanced") {
      onQuestionCountsChange({ mcq: 5, fillBlank: 4, trueFalse: 4, shortAnswer: 2 });
    } else {
      onQuestionCountsChange({ mcq: 10, fillBlank: 5, trueFalse: 5, shortAnswer: 4 });
    }
  };

  const handleTextFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (text.trim()) {
        onSyllabusChange(text.slice(0, 20000));
        if (!customTitle.trim()) {
          const baseName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
          onCustomTitleChange(baseName);
        }
      }
    } finally {
      e.target.value = "";
    }
  };

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length > 0) {
      await addImageFiles(files);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length === 0) return;

    const imageFiles = files.filter((f) => f.type.startsWith("image/"));
    const textFiles = files.filter(
      (f) => f.type.startsWith("text/") || /\.(txt|md|csv)$/i.test(f.name)
    );

    if (imageFiles.length > 0) {
      await addImageFiles(imageFiles);
    }
    if (textFiles.length > 0) {
      const content = await textFiles[0].text();
      if (content.trim()) {
        onSyllabusChange(content.slice(0, 20000));
      }
    }
  };

  const croppingImage = images.find((img) => img.id === croppingImageId) ?? null;

  const sectionRows: Array<{
    key: keyof QuestionCounts;
    label: string;
    hint: string;
    max: number;
  }> = [
    {
      key: "mcq",
      label: "Multiple Choice (MCQs)",
      hint: "4 options, 1 mark each",
      max: 20,
    },
    {
      key: "fillBlank",
      label: "Fill in the Blanks (F/B)",
      hint: "Type directly inside sentence blanks",
      max: 20,
    },
    {
      key: "trueFalse",
      label: "True or False (T/F)",
      hint: "Conceptual statement verification",
      max: 20,
    },
    {
      key: "shortAnswer",
      label: "Short Answer (Typed)",
      hint: "Open-response graded against rubric",
      max: 12,
    },
  ];

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Syllabus Text + Screenshots / Cropped Images */}
        <section className="lg:col-span-7 space-y-6">
          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Tell AI your syllabus, get a full interactive test.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              Paste your syllabus text, upload photos, or drop/paste screenshots and cropped
              slides below. Azeem Test Maker reads everything and builds your full test.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                Try a sample syllabus or upload a text file
              </span>
              <div>
                <input
                  ref={textFileInputRef}
                  type="file"
                  accept=".txt,.md,.csv"
                  onChange={handleTextFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => textFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 py-1 px-2 rounded-md hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  Load .txt / .md file
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {SAMPLE_SYLLABI.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    onSyllabusChange(sample.content);
                    onCustomTitleChange(sample.title);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`bg-white border rounded-xl p-5 sm:p-6 space-y-5 transition-colors ${
              isDragging
                ? "border-blue-600 ring-2 ring-blue-600/15 bg-blue-50/20"
                : "border-slate-200"
            }`}
          >
            <div>
              <label
                htmlFor="exam-title-input"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Test Title <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="exam-title-input"
                type="text"
                value={customTitle}
                onChange={(e) => onCustomTitleChange(e.target.value)}
                placeholder="e.g., Biology Midterm Practice Test"
                maxLength={120}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="syllabus-textarea"
                  className="block text-sm font-medium text-slate-800"
                >
                  Syllabus Text{" "}
                  <span className="text-slate-400 font-normal">
                    (optional if images attached)
                  </span>
                </label>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {syllabus.length.toLocaleString()} / 20,000 chars
                </span>
              </div>
              <textarea
                id="syllabus-textarea"
                value={syllabus}
                onChange={(e) => onSyllabusChange(e.target.value)}
                placeholder="Paste your syllabus, chapters, key concepts, or leave blank if you attach screenshots/images below..."
                rows={8}
                maxLength={20000}
                className="w-full px-3.5 py-3 text-sm leading-relaxed bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors resize-y min-h-[180px]"
              />
            </div>

            {/* Screenshots, Cropped Pics & Images Section */}
            <div className="pt-2 border-t border-slate-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-slate-800">
                    Screenshots, Cropped Pics & Images
                  </div>
                  <div className="text-xs text-slate-500">
                    Upload photos, drag & drop, or press Ctrl+V (Cmd+V) to paste screenshots. Up to{" "}
                    {MAX_IMAGES} images.
                  </div>
                </div>

                <div>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    multiple
                    onChange={handleImageFileSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={images.length >= MAX_IMAGES || isGenerating}
                    onClick={() => imageInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 text-xs font-semibold hover:bg-white hover:border-blue-500 hover:text-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>Add Images</span>
                  </button>
                </div>
              </div>

              {imageNotice && (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  {imageNotice}
                </div>
              )}

              {images.length === 0 ? (
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="w-full py-6 px-4 border border-dashed border-slate-300 rounded-lg bg-slate-50/70 hover:bg-slate-50 hover:border-blue-400 transition-colors text-center space-y-1"
                >
                  <div className="text-xs font-medium text-slate-700">
                    Click to attach syllabus photos, textbook pages, or cropped screenshots
                  </div>
                  <div className="text-xs text-slate-400">
                    Or drag files here · Paste from clipboard anytime with Ctrl+V / Cmd+V
                  </div>
                </button>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {images.map((img) => (
                    <div
                      key={img.id}
                      className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50 flex flex-col"
                    >
                      <div className="aspect-[16/10] bg-slate-100 flex items-center justify-center overflow-hidden">
                        <img
                          src={buildDataUrl(img)}
                          alt={img.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="px-3 py-2 bg-white border-t border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-800 truncate">
                            {img.name}
                          </div>
                          <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {formatBytes(img.sizeBytes)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setCroppingImageId(img.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-blue-700 hover:bg-blue-50 transition-colors whitespace-nowrap"
                          >
                            <Crop className="w-3.5 h-3.5" />
                            <span>Crop</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${img.name}`}
                            onClick={() =>
                              onImagesChange(images.filter((item) => item.id !== img.id))
                            }
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right Column: Blueprint & Generate */}
        <aside className="lg:col-span-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Test Blueprint
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Choose question formats and difficulty
                </p>
              </div>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => applyPack("quick")}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white hover:text-slate-900 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  8 Qs
                </button>
                <button
                  type="button"
                  onClick={() => applyPack("balanced")}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white hover:text-slate-900 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  15 Qs
                </button>
                <button
                  type="button"
                  onClick={() => applyPack("full")}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white hover:text-slate-900 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  24 Qs
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {sectionRows.map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-4 py-1"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">
                      {row.label}
                    </div>
                    <div className="text-xs text-slate-500">{row.hint}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      aria-label={`Decrease ${row.label}`}
                      disabled={questionCounts[row.key] <= 0 || isGenerating}
                      onClick={() => updateCount(row.key, -1, row.max)}
                      className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-mono text-sm font-semibold text-slate-900 w-7 text-center tabular-nums">
                      {questionCounts[row.key]}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase ${row.label}`}
                      disabled={questionCounts[row.key] >= row.max || isGenerating}
                      onClick={() => updateCount(row.key, 1, row.max)}
                      className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="text-sm font-medium text-slate-800">Difficulty Level</div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                {(["foundational", "standard", "challenging"] as DifficultyLevel[]).map(
                  (level) => {
                    const active = difficulty === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        disabled={isGenerating}
                        onClick={() => onDifficultyChange(level)}
                        className={`py-2 px-2 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? "bg-white text-slate-900 shadow-sm"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {level}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100">
              <div>
                <div className="text-sm font-medium text-slate-800">Exam Timer</div>
                <div className="text-xs text-slate-500">
                  Optional countdown during the test
                </div>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => onTimedModeChange(false)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    !timedMode
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Untimed
                </button>
                <button
                  type="button"
                  onClick={() => onTimedModeChange(true)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    timedMode
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Timed
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 font-mono tabular-nums">
              <span>{totalQuestions} Questions</span>
              <span aria-hidden="true">·</span>
              <span>~{estimatedMarks} Marks</span>
              <span aria-hidden="true">·</span>
              <span>{images.length} Images</span>
              <span aria-hidden="true">·</span>
              <span>~{estimatedMinutes} Min</span>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              disabled={isGenerating || totalQuestions < 1 || !hasValidInput}
              onClick={onGenerate}
              className="w-full py-3 px-4 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating your full test...</span>
                </>
              ) : (
                <span>Generate Full Test</span>
              )}
            </button>

            {!hasValidInput && !error && (
              <p className="text-xs text-slate-400 text-center">
                Enter at least 10 characters of syllabus text or attach a screenshot/image.
              </p>
            )}
          </div>
        </aside>
      </div>

      {croppingImage && (
        <ImageCropModal
          image={croppingImage}
          onClose={() => setCroppingImageId(null)}
          onSave={(cropped) => {
            onImagesChange(
              images.map((item) => (item.id === cropped.id ? cropped : item))
            );
            setCroppingImageId(null);
          }}
        />
      )}
    </main>
  );
};
