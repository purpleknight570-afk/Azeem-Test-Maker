import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, Type } from "@google/genai";
import type {
  AnswerMap,
  DifficultyLevel,
  ExamQuestion,
  FillBlankQuestion,
  GeneratedExam,
  GradedExamReport,
  McqQuestion,
  QuestionCounts,
  QuestionGradeResult,
  QuestionType,
  SectionSummary,
  ShortAnswerQuestion,
  TopicSummary,
  TrueFalseQuestion,
} from "./src/types/exam.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = "gemini-4-hydrogen";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error("GEMINI_API_KEY is not configured in environment secrets.");
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function normalizeAnswerText(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"'`]+$/g, "")
    .replace(/\s+/g, " ");
}

function computeGradeLetter(percentage: number): string {
  if (percentage >= 93) return "A+";
  if (percentage >= 85) return "A";
  if (percentage >= 77) return "B+";
  if (percentage >= 70) return "B";
  if (percentage >= 60) return "C";
  if (percentage >= 50) return "D";
  return "F";
}

function sectionLabel(type: QuestionType): string {
  switch (type) {
    case "mcq":
      return "Multiple Choice";
    case "fill_blank":
      return "Fill in the Blanks";
    case "true_false":
      return "True or False";
    case "short_answer":
      return "Short Answer";
  }
}

function parseJsonSafe<T>(rawText: string | undefined, fallbackMsg: string): T {
  if (!rawText) {
    throw new Error(fallbackMsg);
  }
  const trimmed = rawText.trim();
  const cleanJson = trimmed.startsWith("```")
    ? trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    : trimmed;
  return JSON.parse(cleanJson) as T;
}

const app = express();
app.use(express.json({ limit: "25mb" }));

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);
const MAX_IMAGES_PER_REQUEST = 5;
const MAX_IMAGE_BASE64_LENGTH = 8 * 1024 * 1024; // ~6 MB decoded

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

app.post("/api/generate-test", async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      syllabus?: unknown;
      images?: unknown;
      customTitle?: unknown;
      difficulty?: unknown;
      questionCounts?: Partial<QuestionCounts>;
    };

    const syllabus =
      typeof body?.syllabus === "string" ? body.syllabus.trim().slice(0, 20000) : "";

    const rawImages = Array.isArray(body?.images) ? body.images : [];
    if (rawImages.length > MAX_IMAGES_PER_REQUEST) {
      res.status(400).json({
        error: `Please attach at most ${MAX_IMAGES_PER_REQUEST} images per test.`,
      });
      return;
    }

    const validatedImages: Array<{ mimeType: string; data: string }> = [];
    for (const item of rawImages) {
      if (!item || typeof item !== "object") continue;
      const imgObj = item as { mimeType?: unknown; dataBase64?: unknown };
      if (
        typeof imgObj.mimeType !== "string" ||
        !ALLOWED_IMAGE_MIME_TYPES.has(imgObj.mimeType) ||
        typeof imgObj.dataBase64 !== "string"
      ) {
        res.status(400).json({
          error: "Unsupported image format. Please use PNG, JPEG, WEBP, or GIF.",
        });
        return;
      }
      const cleanBase64 = imgObj.dataBase64.replace(/^data:[^;]+;base64,/, "").trim();
      if (!cleanBase64 || cleanBase64.length > MAX_IMAGE_BASE64_LENGTH) {
        res.status(400).json({
          error: "One of the attached images is empty or exceeds the 6 MB size limit.",
        });
        return;
      }
      validatedImages.push({
        mimeType: imgObj.mimeType,
        data: cleanBase64,
      });
    }

    if (syllabus.length < 10 && validatedImages.length === 0) {
      res.status(400).json({
        error:
          "Please enter at least 10 characters of syllabus text or attach at least one screenshot or image.",
      });
      return;
    }

    const customTitle =
      typeof body.customTitle === "string" ? body.customTitle.trim().slice(0, 120) : "";

    const validDifficulties: DifficultyLevel[] = ["foundational", "standard", "challenging"];
    const difficulty: DifficultyLevel = validDifficulties.includes(body.difficulty as DifficultyLevel)
      ? (body.difficulty as DifficultyLevel)
      : "standard";

    const counts: QuestionCounts = {
      mcq: clampInt(body.questionCounts?.mcq, 0, 20, 5),
      fillBlank: clampInt(body.questionCounts?.fillBlank, 0, 20, 4),
      trueFalse: clampInt(body.questionCounts?.trueFalse, 0, 20, 4),
      shortAnswer: clampInt(body.questionCounts?.shortAnswer, 0, 12, 2),
    };

    const totalRequested = counts.mcq + counts.fillBlank + counts.trueFalse + counts.shortAnswer;
    if (totalRequested < 1) {
      res.status(400).json({
        error: "Select at least 1 question across any section to generate a test.",
      });
      return;
    }
    if (totalRequested > 40) {
      res.status(400).json({
        error: "Please keep the total number of questions at 40 or fewer per test.",
      });
      return;
    }

    const ai = getGeminiClient();

    const promptLines = [
      "You are an expert academic examiner creating a comprehensive, fair, well-structured exam directly from the user's syllabus materials (text notes and/or attached screenshots, photos, or cropped lecture slides).",
      "",
      `Difficulty Level: ${difficulty.toUpperCase()}`,
      customTitle ? `Preferred Exam Title: ${customTitle}` : "Generate a clear academic exam title based on the syllabus.",
      "",
      "Required exact question counts:",
      `- Multiple Choice (mcqs): exactly ${counts.mcq} questions (4 clear options each, 1 correct option, 1 mark each).`,
      `- Fill in the Blanks (fillBlanks): exactly ${counts.fillBlank} questions. Each must split a natural sentence into 'promptBefore' and 'promptAfter' around ONE clear missing key term/concept, plus 'acceptedAnswers' (1 to 4 valid exact answers/synonyms), 1 mark each.`,
      `- True or False (trueFalse): exactly ${counts.trueFalse} clear, unambiguous factual/conceptual statements with boolean 'correctAnswer', 1 mark each.`,
      `- Short Answer (shortAnswers): exactly ${counts.shortAnswer} questions requiring a 1-3 sentence typed explanation, calculation, or reasoning, with 'modelAnswer', 2-4 concise 'keyPoints', and 2 or 3 marks each.`,
      "",
      "Coverage rules:",
      "- Carefully read all text, tables, diagrams, and bullet points in any attached images as well as any typed syllabus text.",
      "- Distribute questions across the topics present in the syllabus.",
      "- Never repeat the exact same question across sections.",
      "- Keep 'topic' short (2-5 words matching the syllabus unit/topic).",
      "- Provide a concise 1-2 sentence 'explanation' for every question so the student learns during review.",
      "- If a requested section count is 0, return an empty array [] for that section.",
    ];

    if (syllabus) {
      promptLines.push("", "--- STUDENT SYLLABUS TEXT ---", syllabus);
    }
    if (validatedImages.length > 0) {
      promptLines.push(
        "",
        `--- ATTACHED SYLLABUS IMAGES: ${validatedImages.length} image(s) provided below ---`
      );
    }

    const parts = [
      ...validatedImages.map((img) => ({
        inlineData: {
          mimeType: img.mimeType,
          data: img.data,
        },
      })),
      { text: promptLines.join("\n") },
    ];

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: { parts },
      config: {
        systemInstruction:
          "You generate accurate academic examinations strictly adhering to the requested schema and exact question counts per section.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            examTitle: { type: Type.STRING },
            subject: { type: Type.STRING },
            estimatedMinutes: { type: Type.INTEGER },
            instructions: { type: Type.STRING },
            mcqs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  topic: { type: Type.STRING },
                  question: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  correctIndex: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                },
                required: ["topic", "question", "options", "correctIndex", "explanation"],
              },
            },
            fillBlanks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  topic: { type: Type.STRING },
                  promptBefore: { type: Type.STRING },
                  promptAfter: { type: Type.STRING },
                  acceptedAnswers: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  explanation: { type: Type.STRING },
                },
                required: ["topic", "promptBefore", "promptAfter", "acceptedAnswers", "explanation"],
              },
            },
            trueFalse: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  topic: { type: Type.STRING },
                  statement: { type: Type.STRING },
                  correctAnswer: { type: Type.BOOLEAN },
                  explanation: { type: Type.STRING },
                },
                required: ["topic", "statement", "correctAnswer", "explanation"],
              },
            },
            shortAnswers: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  topic: { type: Type.STRING },
                  question: { type: Type.STRING },
                  modelAnswer: { type: Type.STRING },
                  keyPoints: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  marks: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                },
                required: ["topic", "question", "modelAnswer", "keyPoints", "marks", "explanation"],
              },
            },
          },
          required: [
            "examTitle",
            "subject",
            "estimatedMinutes",
            "instructions",
            "mcqs",
            "fillBlanks",
            "trueFalse",
            "shortAnswers",
          ],
        },
      },
    });

    interface RawExamPayload {
      examTitle: string;
      subject: string;
      estimatedMinutes: number;
      instructions: string;
      mcqs: Array<{
        topic: string;
        question: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>;
      fillBlanks: Array<{
        topic: string;
        promptBefore: string;
        promptAfter: string;
        acceptedAnswers: string[];
        explanation: string;
      }>;
      trueFalse: Array<{
        topic: string;
        statement: string;
        correctAnswer: boolean;
        explanation: string;
      }>;
      shortAnswers: Array<{
        topic: string;
        question: string;
        modelAnswer: string;
        keyPoints: string[];
        marks: number;
        explanation: string;
      }>;
    }

    const raw = parseJsonSafe<RawExamPayload>(
      response.text,
      "The AI returned an empty response while building your test. Please try again."
    );

    const questions: ExamQuestion[] = [];

    (raw.mcqs ?? []).slice(0, counts.mcq).forEach((item, idx) => {
      const options = Array.isArray(item.options) && item.options.length >= 2
        ? item.options.slice(0, 4)
        : ["Option A", "Option B", "Option C", "Option D"];
      const correctIndex =
        typeof item.correctIndex === "number" &&
        item.correctIndex >= 0 &&
        item.correctIndex < options.length
          ? item.correctIndex
          : 0;
      const q: McqQuestion = {
        id: `mcq-${idx + 1}`,
        type: "mcq",
        topic: item.topic || "General",
        question: item.question,
        options,
        correctIndex,
        marks: 1,
        explanation: item.explanation || "",
      };
      questions.push(q);
    });

    (raw.fillBlanks ?? []).slice(0, counts.fillBlank).forEach((item, idx) => {
      const accepted = Array.isArray(item.acceptedAnswers) && item.acceptedAnswers.length > 0
        ? item.acceptedAnswers.filter((a) => typeof a === "string" && a.trim().length > 0)
        : ["answer"];
      const q: FillBlankQuestion = {
        id: `fb-${idx + 1}`,
        type: "fill_blank",
        topic: item.topic || "General",
        promptBefore: item.promptBefore ?? "",
        promptAfter: item.promptAfter ?? "",
        acceptedAnswers: accepted,
        marks: 1,
        explanation: item.explanation || "",
      };
      questions.push(q);
    });

    (raw.trueFalse ?? []).slice(0, counts.trueFalse).forEach((item, idx) => {
      const q: TrueFalseQuestion = {
        id: `tf-${idx + 1}`,
        type: "true_false",
        topic: item.topic || "General",
        statement: item.statement,
        correctAnswer: Boolean(item.correctAnswer),
        marks: 1,
        explanation: item.explanation || "",
      };
      questions.push(q);
    });

    (raw.shortAnswers ?? []).slice(0, counts.shortAnswer).forEach((item, idx) => {
      const marks = clampInt(item.marks, 1, 5, 2);
      const q: ShortAnswerQuestion = {
        id: `sa-${idx + 1}`,
        type: "short_answer",
        topic: item.topic || "General",
        question: item.question,
        modelAnswer: item.modelAnswer || "",
        keyPoints: Array.isArray(item.keyPoints) ? item.keyPoints : [],
        marks,
        explanation: item.explanation || "",
      };
      questions.push(q);
    });

    if (questions.length === 0) {
      res.status(502).json({
        error: "Could not generate valid questions from that syllabus. Please add a bit more detail and try again.",
      });
      return;
    }

    const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);
    const exam: GeneratedExam = {
      id: `exam-${Date.now()}`,
      examTitle: customTitle || raw.examTitle || "Syllabus Assessment",
      subject: raw.subject || "General Studies",
      difficulty,
      estimatedMinutes: clampInt(raw.estimatedMinutes, 5, 180, Math.max(10, questions.length * 2)),
      instructions:
        raw.instructions ||
        "Answer every question across all sections. When finished, press Done to calculate your percentage and view full feedback.",
      syllabusPreview:
        syllabus.slice(0, 260) ||
        `Generated from ${validatedImages.length} attached syllabus ${
          validatedImages.length === 1 ? "image" : "images"
        } (${raw.subject || "General Studies"}).`,
      createdAt: new Date().toISOString(),
      questions,
      totalMarks,
    };

    res.json({ exam });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate test.";
    console.error("Error in /api/generate-test:", message);
    res.status(500).json({ error: message });
  }
});

app.post("/api/grade-test", async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      exam?: GeneratedExam;
      answers?: AnswerMap;
    };

    if (!body?.exam || !Array.isArray(body.exam.questions) || !body.answers || typeof body.answers !== "object") {
      res.status(400).json({ error: "Invalid exam or answers payload." });
      return;
    }

    const exam = body.exam;
    const answers = body.answers;

    interface AiGradeTask {
      questionId: string;
      type: "fill_blank" | "short_answer";
      prompt: string;
      expected: string;
      keyPoints?: string[];
      studentResponse: string;
      maxMarks: number;
    }

    const aiTasks: AiGradeTask[] = [];
    const resultsById = new Map<string, QuestionGradeResult>();
    let answeredCount = 0;

    for (const q of exam.questions) {
      const rawAns = answers[q.id];

      if (q.type === "mcq") {
        const selectedIdx = typeof rawAns === "number" ? rawAns : -1;
        const isAnswered = selectedIdx >= 0 && selectedIdx < q.options.length;
        if (isAnswered) answeredCount++;
        const isCorrect = isAnswered && selectedIdx === q.correctIndex;
        resultsById.set(q.id, {
          questionId: q.id,
          type: q.type,
          topic: q.topic,
          earnedMarks: isCorrect ? q.marks : 0,
          maxMarks: q.marks,
          status: !isAnswered ? "skipped" : isCorrect ? "correct" : "incorrect",
          userAnswerDisplay: isAnswered ? q.options[selectedIdx] : "No option selected",
          correctAnswerDisplay: q.options[q.correctIndex] ?? "",
          feedback: isCorrect
            ? "Correct choice."
            : q.explanation || `The correct answer is "${q.options[q.correctIndex]}".`,
        });
      } else if (q.type === "true_false") {
        const isAnswered = typeof rawAns === "boolean";
        if (isAnswered) answeredCount++;
        const isCorrect = isAnswered && rawAns === q.correctAnswer;
        resultsById.set(q.id, {
          questionId: q.id,
          type: q.type,
          topic: q.topic,
          earnedMarks: isCorrect ? q.marks : 0,
          maxMarks: q.marks,
          status: !isAnswered ? "skipped" : isCorrect ? "correct" : "incorrect",
          userAnswerDisplay: isAnswered ? (rawAns ? "True" : "False") : "No selection",
          correctAnswerDisplay: q.correctAnswer ? "True" : "False",
          feedback: isCorrect
            ? "Correct."
            : q.explanation || `The statement is ${q.correctAnswer ? "True" : "False"}.`,
        });
      } else if (q.type === "fill_blank") {
        const userText = typeof rawAns === "string" ? rawAns.trim() : "";
        if (userText.length > 0) answeredCount++;

        if (!userText) {
          resultsById.set(q.id, {
            questionId: q.id,
            type: q.type,
            topic: q.topic,
            earnedMarks: 0,
            maxMarks: q.marks,
            status: "skipped",
            userAnswerDisplay: "Blank left empty",
            correctAnswerDisplay: q.acceptedAnswers[0] ?? "",
            feedback: q.explanation || `Expected "${q.acceptedAnswers[0]}".`,
          });
        } else {
          const normalizedUser = normalizeAnswerText(userText);
          const exactMatch = q.acceptedAnswers.some(
            (acc) => normalizeAnswerText(acc) === normalizedUser
          );
          if (exactMatch) {
            resultsById.set(q.id, {
              questionId: q.id,
              type: q.type,
              topic: q.topic,
              earnedMarks: q.marks,
              maxMarks: q.marks,
              status: "correct",
              userAnswerDisplay: userText,
              correctAnswerDisplay: q.acceptedAnswers[0] ?? "",
              feedback: "Exact match.",
            });
          } else {
            aiTasks.push({
              questionId: q.id,
              type: "fill_blank",
              prompt: `${q.promptBefore} [____] ${q.promptAfter}`,
              expected: q.acceptedAnswers.join(" / "),
              studentResponse: userText,
              maxMarks: q.marks,
            });
          }
        }
      } else if (q.type === "short_answer") {
        const userText = typeof rawAns === "string" ? rawAns.trim() : "";
        if (userText.length > 0) answeredCount++;

        if (!userText) {
          resultsById.set(q.id, {
            questionId: q.id,
            type: q.type,
            topic: q.topic,
            earnedMarks: 0,
            maxMarks: q.marks,
            status: "skipped",
            userAnswerDisplay: "No answer typed",
            correctAnswerDisplay: q.modelAnswer,
            feedback: q.explanation || "Question was left unanswered.",
          });
        } else {
          aiTasks.push({
            questionId: q.id,
            type: "short_answer",
            prompt: q.question,
            expected: q.modelAnswer,
            keyPoints: q.keyPoints,
            studentResponse: userText,
            maxMarks: q.marks,
          });
        }
      }
    }

    if (aiTasks.length > 0) {
      const ai = getGeminiClient();
      const gradingPrompt = [
        "Grade the following student responses fairly and accurately.",
        "For 'fill_blank': accept valid spelling variants, minor typos, or equivalent scientific/academic terms that clearly mean the same thing as the expected answer (award full maxMarks if valid, otherwise 0).",
        "For 'short_answer': award marks from 0 up to maxMarks (integers or .5 halves allowed) based on how well the student's response covers the keyPoints and modelAnswer. Give concise 1-2 sentence constructive feedback.",
        "",
        JSON.stringify(aiTasks, null, 2),
      ].join("\n");

      const aiResponse = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: gradingPrompt,
        config: {
          systemInstruction:
            "You are a fair academic grader evaluating typed student test responses against rubrics.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              grades: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    questionId: { type: Type.STRING },
                    earnedMarks: { type: Type.NUMBER },
                    feedback: { type: Type.STRING },
                  },
                  required: ["questionId", "earnedMarks", "feedback"],
                },
              },
              overallNote: { type: Type.STRING },
            },
            required: ["grades", "overallNote"],
          },
        },
      });

      interface RawGradeResponse {
        grades: Array<{
          questionId: string;
          earnedMarks: number;
          feedback: string;
        }>;
        overallNote: string;
      }

      const graded = parseJsonSafe<RawGradeResponse>(
        aiResponse.text,
        "Unable to grade typed answers at the moment."
      );

      const gradeMap = new Map(graded.grades.map((g) => [g.questionId, g]));

      for (const task of aiTasks) {
        const q = exam.questions.find((item) => item.id === task.questionId);
        if (!q) continue;
        const g = gradeMap.get(task.questionId);
        const clamped = g
          ? Math.max(0, Math.min(task.maxMarks, Math.round(g.earnedMarks * 2) / 2))
          : 0;
        const status: QuestionGradeResult["status"] =
          clamped >= task.maxMarks
            ? "correct"
            : clamped > 0
            ? "partial"
            : "incorrect";

        resultsById.set(q.id, {
          questionId: q.id,
          type: q.type,
          topic: q.topic,
          earnedMarks: clamped,
          maxMarks: task.maxMarks,
          status,
          userAnswerDisplay: task.studentResponse,
          correctAnswerDisplay:
            q.type === "fill_blank"
              ? q.acceptedAnswers[0] ?? ""
              : q.type === "short_answer"
              ? q.modelAnswer
              : "",
          feedback: g?.feedback || q.explanation || "Evaluated against rubric.",
        });
      }
    }

    const orderedResults: QuestionGradeResult[] = exam.questions.map((q) => {
      const existing = resultsById.get(q.id);
      if (existing) return existing;
      return {
        questionId: q.id,
        type: q.type,
        topic: q.topic,
        earnedMarks: 0,
        maxMarks: q.marks,
        status: "skipped",
        userAnswerDisplay: "Unanswered",
        correctAnswerDisplay: "",
        feedback: q.explanation || "",
      };
    });

    const totalScore = orderedResults.reduce((sum, r) => sum + r.earnedMarks, 0);
    const maxScore = orderedResults.reduce((sum, r) => sum + r.maxMarks, 0);
    const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 1000) / 10 : 0;
    const gradeLetter = computeGradeLetter(percentage);

    const sectionOrder: QuestionType[] = ["mcq", "fill_blank", "true_false", "short_answer"];
    const sectionSummaries: SectionSummary[] = sectionOrder
      .map((type) => {
        const items = orderedResults.filter((r) => r.type === type);
        if (items.length === 0) return null;
        const earnedMarks = items.reduce((s, r) => s + r.earnedMarks, 0);
        const sMax = items.reduce((s, r) => s + r.maxMarks, 0);
        return {
          type,
          label: sectionLabel(type),
          earnedMarks,
          maxMarks: sMax,
          percentage: sMax > 0 ? Math.round((earnedMarks / sMax) * 1000) / 10 : 0,
          correctCount: items.filter((r) => r.status === "correct").length,
          totalCount: items.length,
        };
      })
      .filter((s): s is SectionSummary => s !== null);

    const topicMap = new Map<string, { earned: number; max: number }>();
    for (const r of orderedResults) {
      const key = r.topic || "General";
      const prev = topicMap.get(key) ?? { earned: 0, max: 0 };
      topicMap.set(key, {
        earned: prev.earned + r.earnedMarks,
        max: prev.max + r.maxMarks,
      });
    }
    const topicSummaries: TopicSummary[] = Array.from(topicMap.entries()).map(([topic, vals]) => ({
      topic,
      earnedMarks: vals.earned,
      maxMarks: vals.max,
      percentage: vals.max > 0 ? Math.round((vals.earned / vals.max) * 1000) / 10 : 0,
    }));

    const strongestTopic = [...topicSummaries].sort((a, b) => b.percentage - a.percentage)[0];
    const weakestTopic = [...topicSummaries].sort((a, b) => a.percentage - b.percentage)[0];

    let summaryFeedback = `You scored ${totalScore} out of ${maxScore} (${percentage}%).`;
    if (topicSummaries.length > 1 && strongestTopic && weakestTopic && strongestTopic.topic !== weakestTopic.topic) {
      summaryFeedback += ` Strongest area: ${strongestTopic.topic} (${strongestTopic.percentage}%). Review recommended: ${weakestTopic.topic} (${weakestTopic.percentage}%).`;
    } else if (percentage >= 85) {
      summaryFeedback += " Excellent command of the syllabus concepts.";
    } else if (percentage >= 60) {
      summaryFeedback += " Solid foundation—review the explanations below to close remaining gaps.";
    } else {
      summaryFeedback += " Review the answer key and explanations below, then try retaking the test.";
    }

    const report: GradedExamReport = {
      examId: exam.id,
      examTitle: exam.examTitle,
      totalScore,
      maxScore,
      percentage,
      gradeLetter,
      passed: percentage >= 50,
      answeredCount,
      totalQuestions: exam.questions.length,
      summaryFeedback,
      sectionSummaries,
      topicSummaries,
      results: orderedResults,
      gradedAt: new Date().toISOString(),
    };

    res.json({ report });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to grade test.";
    console.error("Error in /api/grade-test:", message);
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build output not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Azeem Test Maker server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
