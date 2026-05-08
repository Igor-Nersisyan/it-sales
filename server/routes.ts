import type { Express } from "express";
import { createServer, type Server } from "http";
import OpenAI from "openai";
import multer from "multer";
import { AssemblyAI } from "assemblyai";
import { PROMPTS } from "./prompts";
import { storage } from "./storage";
import { 
  callAnalysisRequestSchema, 
  proposalRequestSchema, 
  scriptRequestSchema,
  chatRequestSchema,
  analysisChatRequestSchema,
  scriptImprovementRequestSchema,
  trainingAnalysisRequestSchema,
  managerSchema,
  DEFAULT_CHECKLIST_CONFIG,
  type CallAnalysisResult,
  type ProposalResult,
  type ScriptResult,
  type TrainingAnalysisResult,
  type ChecklistConfig
} from "@shared/schema";

// Using OpenRouter as AI provider
const openai = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY_UII,
  baseURL: "https://openrouter.ai/api/v1",
  defaultHeaders: {
    "HTTP-Referer": "https://replit.com",
    "X-Title": "IT Sales Automation Dashboard",
  },
});

// AssemblyAI client for audio transcription with speaker diarization
const assemblyai = new AssemblyAI({ apiKey: process.env.assemblyai_api_key || process.env.assemblyai_api_ley });

function parseJsonSafe<T>(content: string | null, defaultValue: T): T {
  if (!content) return defaultValue;
  try {
    return JSON.parse(content) as T;
  } catch {
    return defaultValue;
  }
}

const createDefaultCallAnalysis = (checklistConfig: ChecklistConfig[]): CallAnalysisResult => {
  const checklist: Record<string, { passed: boolean; comment: string }> = {};
  for (const item of checklistConfig) {
    checklist[item.key] = { passed: false, comment: "" };
  }
  return {
    checklist,
    score: 5,
    feedback: "Не удалось полностью проанализировать диалог. Попробуйте ещё раз.",
    strengths: ["Диалог был загружен для анализа"],
    improvements: ["Предоставьте более подробный диалог для точного анализа"],
  };
};

const defaultProposal: ProposalResult = {
  slide1_title: "Коммерческое предложение",
  slide1_subtitle: "IT-Гарант — Ваш надёжный IT-партнёр",
  slide2_main_benefit: "Экономия до 60% на IT-обслуживании",
  slide2_savings_calculation: "Стоимость рассчитывается индивидуально",
  slide3_pain_analysis: ["Анализ IT-проблем вашей компании"],
  slide4_recommended_package: "Оптимальный пакет",
  slide4_package_reason: "Рекомендуем на основе ваших потребностей",
  slide4_monthly_cost: "По запросу",
  slide4_yearly_cost: "По запросу",
  slide4_crm_options: "",
  slide5_steps: ["Аудит инфраструктуры", "Составление плана", "Внедрение", "Поддержка"],
  slide6_bonuses: ["Бесплатный IT-аудит", "Скидка при годовом контракте"],
  slide6_guarantees: ["SLA 99.5%", "Время реакции до 15 минут"],
  slide7_cta: "Свяжитесь с нами для обсуждения деталей!",
  slide7_next_steps: ["Позвоните нам", "Оставьте заявку на сайте"],
  formal_document: "Коммерческое предложение будет сформировано после заполнения всех данных.",
};

const defaultScript: ScriptResult = {
  scenarioTitle: "Скрипт продаж",
  objective: "Установить контакт с клиентом",
  steps: [
    { step: 1, title: "Приветствие", script: "Добрый день!", tips: "Будьте вежливы" },
  ],
};

const defaultTrainingAnalysis: TrainingAnalysisResult = {
  overallScore: 5,
  summary: "Тренировка прошла нормально. Есть области для улучшения.",
  strengths: ["Попытка установить контакт"],
  areasToImprove: ["Работа с возражениями"],
  recommendations: ["Практикуйте технику активного слушания"],
  skillScores: {
    greeting: 5,
    needsIdentification: 5,
    objectionHandling: 5,
    valueProposition: 5,
    closing: 5,
  },
};

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Call Analysis endpoint
  app.post("/api/analyze-call", async (req, res) => {
    try {
      const parsed = callAnalysisRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request body", details: parsed.error.format() });
      }

      const { content, customChecklist } = parsed.data;
      const checklistConfig = customChecklist && customChecklist.length > 0 
        ? customChecklist 
        : DEFAULT_CHECKLIST_CONFIG;
      
      const defaultCallAnalysis = createDefaultCallAnalysis(checklistConfig);
      
      if (content.length > 50000) {
        return res.status(400).json({ error: "Content too long. Maximum 50,000 characters." });
      }

      const response = await openai.chat.completions.create({
        model: "openai/gpt-4.1",
        messages: [
          { role: "system", content: PROMPTS.callAnalysis.system(checklistConfig) },
          { role: "user", content: PROMPTS.callAnalysis.user(content) },
        ],
        max_completion_tokens: 3000,
      });

      const gptResponse = response.choices[0]?.message?.content;
      
      if (!gptResponse || gptResponse.trim().length === 0) {
        console.error("Empty GPT response received");
        return res.json(defaultCallAnalysis);
      }
      
      // Extract JSON from response
      let jsonStr = gptResponse;
      const jsonMatch = gptResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonStr = jsonMatch[0];
      }
      
      const rawResult = parseJsonSafe(jsonStr, defaultCallAnalysis);
      console.log("Parsed result:", rawResult);
      
      // Parse checklist with support for both old (boolean) and new (object with passed/comment) format
      const parseChecklistItem = (item: any): { passed: boolean; comment: string } => {
        if (typeof item === "boolean") {
          return { passed: item, comment: "" };
        }
        if (typeof item === "object" && item !== null) {
          return {
            passed: Boolean(item.passed),
            comment: String(item.comment || "")
          };
        }
        return { passed: false, comment: "" };
      };

      // Build checklist dynamically based on config
      const checklist: Record<string, { passed: boolean; comment: string }> = {};
      for (const item of checklistConfig) {
        checklist[item.key] = parseChecklistItem(rawResult.checklist?.[item.key]);
      }

      const result: CallAnalysisResult = {
        checklist,
        score: Math.max(1, Math.min(10, Number(rawResult.score) || 5)),
        feedback: String(rawResult.feedback || defaultCallAnalysis.feedback),
        strengths: Array.isArray(rawResult.strengths) ? rawResult.strengths.map(String) : defaultCallAnalysis.strengths,
        improvements: Array.isArray(rawResult.improvements) ? rawResult.improvements.map(String) : defaultCallAnalysis.improvements,
        detailedAnalysis: rawResult.detailedAnalysis ? {
          communicationStyle: String(rawResult.detailedAnalysis.communicationStyle || ""),
          emotionalTone: String(rawResult.detailedAnalysis.emotionalTone || ""),
          keyMoments: Array.isArray(rawResult.detailedAnalysis.keyMoments) ? rawResult.detailedAnalysis.keyMoments.map(String) : [],
          missedOpportunities: Array.isArray(rawResult.detailedAnalysis.missedOpportunities) ? rawResult.detailedAnalysis.missedOpportunities.map(String) : [],
          recommendations: Array.isArray(rawResult.detailedAnalysis.recommendations) ? rawResult.detailedAnalysis.recommendations.map(String) : [],
        } : undefined,
      };

      res.json(result);
    } catch (error: any) {
      console.error("Call analysis error:", error?.message || error);
      res.status(500).json({ 
        error: "Failed to analyze call", 
        message: "Произошла ошибка при анализе. Попробуйте ещё раз." 
      });
    }
  });

  // Analysis Chat endpoint - for asking questions about the call
  app.post("/api/analysis-chat", async (req, res) => {
    try {
      const parsed = analysisChatRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request body", details: parsed.error.format() });
      }

      const { question, transcript, analysisResult } = parsed.data;

      const response = await openai.chat.completions.create({
        model: "openai/gpt-4.1",
        messages: [
          { role: "system", content: PROMPTS.analysisChat.system },
          { role: "user", content: PROMPTS.analysisChat.user(question, transcript, analysisResult) },
        ],
        max_completion_tokens: 1000,
      });

      const answer = response.choices[0]?.message?.content || "Извините, не удалось обработать ваш вопрос.";

      res.json({ answer });
    } catch (error: any) {
      console.error("Analysis chat error:", error?.message || error);
      res.status(500).json({ 
        error: "Failed to process question", 
        message: "Произошла ошибка. Попробуйте ещё раз." 
      });
    }
  });

  // Proposal Generation endpoint
  app.post("/api/generate-proposal", async (req, res) => {
    try {
      const parsed = proposalRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request body", details: parsed.error.format() });
      }

      const response = await openai.chat.completions.create({
        model: "openai/gpt-4.1",
        messages: [
          { role: "system", content: PROMPTS.proposalGeneration.system },
          { role: "user", content: PROMPTS.proposalGeneration.user(parsed.data) },
        ],
        max_completion_tokens: 5000,
      });

      const gptContent = response.choices[0]?.message?.content;
      if (!gptContent) {
        return res.json(defaultProposal);
      }
      
      // Extract JSON from response
      let jsonStr = gptContent;
      const jsonMatch = gptContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonStr = jsonMatch[0];
      }
      
      const rawResult = parseJsonSafe(jsonStr, {});
      
      const result: ProposalResult = {
        slide1_title: String(rawResult.slide1_title || `ИТ-аутсорсинг для ${parsed.data.companyName}`),
        slide1_subtitle: String(rawResult.slide1_subtitle || defaultProposal.slide1_subtitle),
        slide2_main_benefit: String(rawResult.slide2_main_benefit || defaultProposal.slide2_main_benefit),
        slide2_savings_calculation: String(rawResult.slide2_savings_calculation || defaultProposal.slide2_savings_calculation),
        slide3_pain_analysis: Array.isArray(rawResult.slide3_pain_analysis) ? rawResult.slide3_pain_analysis.map(String) : defaultProposal.slide3_pain_analysis,
        slide4_recommended_package: String(rawResult.slide4_recommended_package || defaultProposal.slide4_recommended_package),
        slide4_package_reason: String(rawResult.slide4_package_reason || defaultProposal.slide4_package_reason),
        slide4_monthly_cost: String(rawResult.slide4_monthly_cost || defaultProposal.slide4_monthly_cost),
        slide4_yearly_cost: String(rawResult.slide4_yearly_cost || defaultProposal.slide4_yearly_cost),
        slide4_crm_options: String(rawResult.slide4_crm_options || ""),
        slide5_steps: Array.isArray(rawResult.slide5_steps) ? rawResult.slide5_steps.map(String) : defaultProposal.slide5_steps,
        slide6_bonuses: Array.isArray(rawResult.slide6_bonuses) ? rawResult.slide6_bonuses.map(String) : defaultProposal.slide6_bonuses,
        slide6_guarantees: Array.isArray(rawResult.slide6_guarantees) ? rawResult.slide6_guarantees.map(String) : defaultProposal.slide6_guarantees,
        slide7_cta: String(rawResult.slide7_cta || defaultProposal.slide7_cta),
        slide7_next_steps: Array.isArray(rawResult.slide7_next_steps) ? rawResult.slide7_next_steps.map(String) : defaultProposal.slide7_next_steps,
        formal_document: String(rawResult.formal_document || defaultProposal.formal_document),
      };

      res.json(result);
    } catch (error: any) {
      console.error("Proposal generation error:", error?.message || error);
      res.status(500).json({ 
        error: "Failed to generate proposal",
        message: "Произошла ошибка при генерации КП. Попробуйте ещё раз."
      });
    }
  });

  // Sales Script Generation endpoint
  app.post("/api/generate-script", async (req, res) => {
    try {
      const parsed = scriptRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request body", details: parsed.error.format() });
      }

      const { scenarioType, companyDescription, keyUSPs, possibleObjections } = parsed.data;
      const baseScenarioPrompt = PROMPTS.scriptGeneration.scenarios[scenarioType];
      
      // Build personalized prompt with company context
      let userPrompt = baseScenarioPrompt;
      const contextParts = [];
      
      if (companyDescription?.trim()) {
        contextParts.push(`Контекст компании: ${companyDescription.trim()}`);
      }
      if (keyUSPs?.trim()) {
        contextParts.push(`Наши преимущества: ${keyUSPs.trim()}`);
      }
      if (possibleObjections?.trim()) {
        contextParts.push(`Возможные возражения: ${possibleObjections.trim()}`);
      }
      
      if (contextParts.length > 0) {
        userPrompt += "\n\n" + contextParts.join("\n");
      }

      const response = await openai.chat.completions.create({
        model: "openai/gpt-4.1",
        messages: [
          { role: "system", content: PROMPTS.scriptGeneration.system },
          { role: "user", content: userPrompt },
        ],
        max_completion_tokens: 3000,
      });

      const gptResponse = response.choices[0]?.message?.content;
      
      if (!gptResponse || gptResponse.trim().length === 0) {
        console.error("Empty response from OpenAI");
        return res.json(defaultScript);
      }

      // Extract JSON from response (may be wrapped in text)
      let jsonStr = gptResponse;
      const jsonMatch = gptResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonStr = jsonMatch[0];
      }

      let rawResult: any = {};
      try {
        rawResult = JSON.parse(jsonStr);
      } catch (e) {
        console.error("JSON parse error:", e, "Response:", gptResponse.substring(0, 200));
        return res.json(defaultScript);
      }
      
      const scenarioTitles = {
        cold_call: "Холодный звонок",
        inbound_lead: "Входящая заявка",
        lost_client: "Возврат потерянного клиента",
      };
      
      const result: ScriptResult = {
        scenarioTitle: String(rawResult.scenarioTitle || scenarioTitles[scenarioType]),
        objective: String(rawResult.objective || "Назначить встречу или отправить КП"),
        steps: Array.isArray(rawResult.steps) && rawResult.steps.length > 0
          ? rawResult.steps.map((s: any, i: number) => ({
              step: Number(s.step) || i + 1,
              title: String(s.title || `Шаг ${i + 1}`),
              script: String(s.script || ""),
              tips: String(s.tips || ""),
            }))
          : defaultScript.steps,
      };

      res.json(result);
    } catch (error: any) {
      console.error("Script generation error:", error?.message || error);
      res.status(500).json({ 
        error: "Failed to generate script",
        message: "Произошла ошибка при генерации скрипта. Попробуйте ещё раз."
      });
    }
  });

  // Script Improvement endpoint
  app.post("/api/improve-script", async (req, res) => {
    try {
      const parsed = scriptImprovementRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request body", details: parsed.error.format() });
      }

      const { currentScript, feedback, instructions, mode } = parsed.data;

      let systemPrompt: string;
      let userPrompt: string;

      if (mode === "edit" && instructions) {
        systemPrompt = PROMPTS.scriptTargetedEdit.system;
        userPrompt = PROMPTS.scriptTargetedEdit.user(currentScript, instructions);
      } else {
        systemPrompt = PROMPTS.scriptImprovement.system;
        userPrompt = PROMPTS.scriptImprovement.user(currentScript, feedback);
      }

      const response = await openai.chat.completions.create({
        model: "openai/gpt-4.1",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_completion_tokens: 3000,
      });

      const gptResponse = response.choices[0]?.message?.content;
      
      if (!gptResponse) {
        return res.json({ improvedScript: defaultScript, changes: [] });
      }

      let jsonStr = gptResponse;
      const jsonMatch = gptResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonStr = jsonMatch[0];
      }

      const rawResult = parseJsonSafe(jsonStr, {});
      
      const improvedScript: ScriptResult = {
        scenarioTitle: String(rawResult.scenarioTitle || "Улучшенный скрипт"),
        objective: String(rawResult.objective || ""),
        steps: Array.isArray(rawResult.steps) ? rawResult.steps.map((s: any, i: number) => ({
          step: Number(s.step) || i + 1,
          title: String(s.title || `Шаг ${i + 1}`),
          script: String(s.script || ""),
          tips: String(s.tips || ""),
        })) : defaultScript.steps,
      };

      res.json({ 
        improvedScript, 
        changes: Array.isArray(rawResult.changes) ? rawResult.changes.map(String) : [] 
      });
    } catch (error: any) {
      console.error("Script improvement error:", error?.message || error);
      res.status(500).json({ 
        error: "Failed to improve script",
        message: "Произошла ошибка. Попробуйте ещё раз."
      });
    }
  });

  // Audio Transcription endpoint
  const upload = multer({ storage: multer.memoryStorage() });
  app.post("/api/transcribe-audio", upload.single("audio"), async (req, res) => {
    try {
      if (!req.file) {
        console.error("No audio file provided in request");
        return res.status(400).json({ error: "No audio file provided" });
      }

      console.log("Starting transcription for file:", req.file.originalname);
      console.log("File size:", req.file.size, "bytes");
      console.log("File mimetype:", req.file.mimetype);

      // Transcribe audio with AssemblyAI with speaker diarization
      const transcript = await assemblyai.transcripts.transcribe({
        audio: req.file.buffer,
        language_code: "ru",
        speaker_labels: true,
      });

      console.log("Transcription completed, status:", transcript.status);
      console.log("Utterances count:", transcript.utterances?.length || 0);

      // Format the transcript with speaker labels
      let formattedTranscript = "";
      if (transcript.utterances && transcript.utterances.length > 0) {
        for (const utterance of transcript.utterances) {
          const speaker = utterance.speaker ? `Спикер ${utterance.speaker}` : "Неизвестный спикер";
          formattedTranscript += `${speaker}: ${utterance.text}\n\n`;
        }
      } else {
        console.log("No utterances, using full text:", transcript.text?.substring(0, 100));
        formattedTranscript = transcript.text || "";
      }

      res.json({ transcription: formattedTranscript });
    } catch (error: any) {
      console.error("Transcription error details:", {
        message: error?.message,
        code: error?.code,
        status: error?.status,
        stack: error?.stack,
        fullError: JSON.stringify(error)
      });
      res.status(500).json({ 
        error: "Failed to transcribe audio",
        message: "Не удалось транскрибировать аудио. Попробуйте ещё раз."
      });
    }
  });

  // Speaker Identification endpoint
  app.post("/api/identify-speakers", async (req, res) => {
    try {
      const { transcript } = req.body;
      if (!transcript || typeof transcript !== "string") {
        return res.status(400).json({ error: "Transcript is required" });
      }

      const response = await openai.chat.completions.create({
        model: "openai/gpt-4.1",
        messages: [
          { role: "system", content: PROMPTS.speakerIdentification.system },
          { role: "user", content: PROMPTS.speakerIdentification.user(transcript) },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 1000,
      });

      const rawResult = parseJsonSafe(response.choices[0]?.message?.content, { speakers: {} });
      
      console.log("Speaker identification response:", JSON.stringify(rawResult));
      
      // Replace speakers in transcript
      let identifiedTranscript = transcript;
      if (rawResult.speakers && typeof rawResult.speakers === "object" && Object.keys(rawResult.speakers).length > 0) {
        for (const [letter, description] of Object.entries(rawResult.speakers)) {
          const cleanLetter = letter.toUpperCase();
          const regex = new RegExp(`Спикер ${cleanLetter}:`, "g");
          console.log(`Replacing "Спикер ${cleanLetter}:" with "${description}:"`);
          identifiedTranscript = identifiedTranscript.replace(regex, `${description}:`);
        }
      }

      res.json({ transcript: identifiedTranscript, speakers: rawResult.speakers || {} });
    } catch (error: any) {
      console.error("Speaker identification error:", error?.message || error);
      res.status(500).json({
        error: "Failed to identify speakers",
        message: "Не удалось идентифицировать спикеров. Попробуйте ещё раз."
      });
    }
  });

  // 11Labs Voice - Get signed URL for secure voice calls
  app.get("/api/voice/signed-url", async (req, res) => {
    try {
      const agentId = process.env.ELEVENLABS_AGENT_ID;
      const apiKey = process.env.ELEVENLABS_API_KEY;
      const level = req.query.level as string || "level2";
      
      // Validate credentials
      if (!agentId) {
        console.error("ELEVENLABS_AGENT_ID not configured");
        return res.status(503).json({ 
          error: "voice_not_configured",
          message: "Голосовой агент не настроен. Добавьте ELEVENLABS_AGENT_ID в секреты."
        });
      }
      
      if (!apiKey) {
        console.error("ELEVENLABS_API_KEY not configured");
        return res.status(503).json({ 
          error: "voice_not_configured",
          message: "API ключ не настроен. Добавьте ELEVENLABS_API_KEY в секреты."
        });
      }

      // Get signed URL from ElevenLabs API with timeout
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      
      try {
        const response = await fetch(
          `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${agentId}`,
          {
            headers: {
              "xi-api-key": apiKey,
            },
            signal: controller.signal,
          }
        );
        
        clearTimeout(timeout);

        if (!response.ok) {
          let errorMessage = "Не удалось подключиться к голосовому агенту.";
          try {
            const errorData = await response.json();
            console.error("ElevenLabs API error:", errorData);
            if (response.status === 401) {
              errorMessage = "Неверный API ключ ElevenLabs.";
            } else if (response.status === 404) {
              errorMessage = "Агент не найден. Проверьте ELEVENLABS_AGENT_ID.";
            }
          } catch {
            console.error("ElevenLabs API error: status", response.status);
          }
          
          return res.status(response.status >= 500 ? 502 : response.status).json({ 
            error: "elevenlabs_error",
            message: errorMessage
          });
        }

        const data = await response.json();
        
        if (!data.signed_url) {
          console.error("ElevenLabs returned empty signed_url");
          return res.status(502).json({
            error: "invalid_response",
            message: "Получен некорректный ответ от голосового сервиса."
          });
        }
        
        res.json({ 
          signedUrl: data.signed_url,
          level 
        });
      } catch (fetchError: any) {
        clearTimeout(timeout);
        if (fetchError.name === "AbortError") {
          console.error("ElevenLabs API timeout");
          return res.status(504).json({
            error: "timeout",
            message: "Превышено время ожидания ответа от голосового сервиса."
          });
        }
        throw fetchError;
      }
    } catch (error: any) {
      console.error("Voice signed URL error:", error?.message || error);
      res.status(500).json({ 
        error: "internal_error",
        message: "Внутренняя ошибка сервиса. Попробуйте позже."
      });
    }
  });

  // Chat/Trainer endpoint
  app.post("/api/chat", async (req, res) => {
    try {
      const parsed = chatRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request body", details: parsed.error.format() });
      }

      const { messages, level = "level2" } = parsed.data;
      
      if (messages.length > 50) {
        return res.status(400).json({ error: "Too many messages. Start a new conversation." });
      }

      const systemPrompt = PROMPTS.trainerChat[level as keyof typeof PROMPTS.trainerChat];

      const openaiMessages = [
        { role: "system" as const, content: systemPrompt },
        ...messages.map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
      ];

      // Get client response
      const response = await openai.chat.completions.create({
        model: "openai/gpt-4.1",
        messages: openaiMessages,
        max_completion_tokens: 500,
      });

      const message = response.choices[0]?.message?.content || "Извините, я не расслышал. Повторите, пожалуйста.";

      // Analyze user's message for errors
      let errors = [];
      if (messages.length >= 2) {
        try {
          const errorAnalysisMessages = [
            { role: "system" as const, content: PROMPTS.errorAnalysis.system },
            { role: "user" as const, content: PROMPTS.errorAnalysis.user(messages, level) },
          ];

          const errorResponse = await openai.chat.completions.create({
            model: "openai/gpt-4.1",
            messages: errorAnalysisMessages,
            max_completion_tokens: 500,
          });

          const errorContent = errorResponse.choices[0]?.message?.content;
          if (errorContent) {
            const jsonMatch = errorContent.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              const parsed = JSON.parse(jsonMatch[0]);
              errors = parsed.errors || [];
            }
          }
        } catch (errorErr) {
          console.error("Error analysis failed:", errorErr);
          // Continue without error analysis if it fails
        }
      }

      res.json({ message, errors: errors.length > 0 ? errors : undefined });
    } catch (error: any) {
      console.error("Chat error:", error?.message || error);
      res.status(500).json({ 
        error: "Failed to process chat",
        message: "Произошла ошибка. Попробуйте ещё раз."
      });
    }
  });

  // Training Analysis endpoint
  app.post("/api/training-analysis", async (req, res) => {
    try {
      const parsed = trainingAnalysisRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request body", details: parsed.error.format() });
      }

      const { messages, level, managerName } = parsed.data;

      const response = await openai.chat.completions.create({
        model: "openai/gpt-4.1",
        messages: [
          { role: "system", content: PROMPTS.trainingAnalysis.system },
          { role: "user", content: PROMPTS.trainingAnalysis.user(messages, level) },
        ],
        max_completion_tokens: 2000,
      });

      const gptResponse = response.choices[0]?.message?.content;
      
      if (!gptResponse) {
        return res.json(defaultTrainingAnalysis);
      }

      let jsonStr = gptResponse;
      const jsonMatch = gptResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonStr = jsonMatch[0];
      }

      const rawResult = parseJsonSafe(jsonStr, defaultTrainingAnalysis);
      
      const result: TrainingAnalysisResult = {
        overallScore: Math.max(1, Math.min(10, Number(rawResult.overallScore) || 5)),
        summary: String(rawResult.summary || defaultTrainingAnalysis.summary),
        strengths: Array.isArray(rawResult.strengths) ? rawResult.strengths.map(String) : defaultTrainingAnalysis.strengths,
        areasToImprove: Array.isArray(rawResult.areasToImprove) ? rawResult.areasToImprove.map(String) : defaultTrainingAnalysis.areasToImprove,
        recommendations: Array.isArray(rawResult.recommendations) ? rawResult.recommendations.map(String) : defaultTrainingAnalysis.recommendations,
        skillScores: {
          greeting: Math.max(1, Math.min(10, Number(rawResult.skillScores?.greeting) || 5)),
          needsIdentification: Math.max(1, Math.min(10, Number(rawResult.skillScores?.needsIdentification) || 5)),
          objectionHandling: Math.max(1, Math.min(10, Number(rawResult.skillScores?.objectionHandling) || 5)),
          valueProposition: Math.max(1, Math.min(10, Number(rawResult.skillScores?.valueProposition) || 5)),
          closing: Math.max(1, Math.min(10, Number(rawResult.skillScores?.closing) || 5)),
        },
      };

      // Save training session to storage
      const manager = await storage.getManagerByName(managerName);
      if (manager) {
        await storage.createTrainingSession({
          managerId: manager.id,
          managerName: manager.name,
          level,
          score: result.overallScore,
          summary: result.summary,
          strengths: result.strengths,
          areasToImprove: result.areasToImprove,
          messageCount: messages.length,
          skillScores: result.skillScores,
        });
      }

      res.json(result);
    } catch (error: any) {
      console.error("Training analysis error:", error?.message || error);
      res.status(500).json({ 
        error: "Failed to analyze training",
        message: "Произошла ошибка. Попробуйте ещё раз."
      });
    }
  });

  // Voice training analysis endpoint
  app.post("/api/voice-training-analysis", async (req, res) => {
    try {
      const { transcript, level, managerName, duration } = req.body;
      
      if (!transcript || !level || !managerName) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Convert transcript to readable format
      const dialogText = transcript.map((msg: { role: string; text: string }) => {
        const speaker = msg.role === "agent" ? "Клиент" : "Менеджер";
        return `${speaker}: ${msg.text}`;
      }).join("\n");

      const response = await openai.chat.completions.create({
        model: "openai/gpt-4.1",
        messages: [
          { role: "system", content: PROMPTS.trainingAnalysis.system },
          { role: "user", content: PROMPTS.trainingAnalysis.userVoice(dialogText, level, duration) },
        ],
        max_completion_tokens: 2000,
      });

      const gptResponse = response.choices[0]?.message?.content;
      
      if (!gptResponse) {
        return res.json(defaultTrainingAnalysis);
      }

      let jsonStr = gptResponse;
      const jsonMatch = gptResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonStr = jsonMatch[0];
      }

      const rawResult = parseJsonSafe(jsonStr, defaultTrainingAnalysis);
      
      const result: TrainingAnalysisResult = {
        overallScore: Math.max(1, Math.min(10, Number(rawResult.overallScore) || 5)),
        summary: String(rawResult.summary || defaultTrainingAnalysis.summary),
        strengths: Array.isArray(rawResult.strengths) ? rawResult.strengths.map(String) : defaultTrainingAnalysis.strengths,
        areasToImprove: Array.isArray(rawResult.areasToImprove) ? rawResult.areasToImprove.map(String) : defaultTrainingAnalysis.areasToImprove,
        recommendations: Array.isArray(rawResult.recommendations) ? rawResult.recommendations.map(String) : defaultTrainingAnalysis.recommendations,
        skillScores: {
          greeting: Math.max(1, Math.min(10, Number(rawResult.skillScores?.greeting) || 5)),
          needsIdentification: Math.max(1, Math.min(10, Number(rawResult.skillScores?.needsIdentification) || 5)),
          objectionHandling: Math.max(1, Math.min(10, Number(rawResult.skillScores?.objectionHandling) || 5)),
          valueProposition: Math.max(1, Math.min(10, Number(rawResult.skillScores?.valueProposition) || 5)),
          closing: Math.max(1, Math.min(10, Number(rawResult.skillScores?.closing) || 5)),
        },
      };

      // Save voice training session to storage
      const manager = await storage.getManagerByName(managerName);
      if (manager) {
        await storage.createTrainingSession({
          managerId: manager.id,
          managerName: manager.name,
          level,
          score: result.overallScore,
          summary: result.summary,
          strengths: result.strengths,
          areasToImprove: result.areasToImprove,
          messageCount: transcript.length,
          skillScores: result.skillScores,
          isVoiceCall: true,
          duration: duration,
        });
      }

      res.json(result);
    } catch (error: any) {
      console.error("Voice training analysis error:", error?.message || error);
      res.status(500).json({ 
        error: "Failed to analyze voice training",
        message: "Произошла ошибка при анализе голосового звонка. Попробуйте ещё раз."
      });
    }
  });

  // Manager endpoints
  app.get("/api/managers", async (req, res) => {
    try {
      const managers = await storage.getManagers();
      res.json(managers);
    } catch (error: any) {
      console.error("Get managers error:", error?.message || error);
      res.status(500).json({ error: "Failed to get managers" });
    }
  });

  app.post("/api/managers", async (req, res) => {
    try {
      const parsed = managerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request body", details: parsed.error.format() });
      }

      // Check if manager already exists
      const existing = await storage.getManagerByName(parsed.data.name);
      if (existing) {
        return res.json(existing);
      }

      const manager = await storage.createManager(parsed.data);
      res.json(manager);
    } catch (error: any) {
      console.error("Create manager error:", error?.message || error);
      res.status(500).json({ error: "Failed to create manager" });
    }
  });

  // Training sessions endpoints
  app.get("/api/training-sessions", async (req, res) => {
    try {
      const sessions = await storage.getTrainingSessions();
      res.json(sessions);
    } catch (error: any) {
      console.error("Get training sessions error:", error?.message || error);
      res.status(500).json({ error: "Failed to get training sessions" });
    }
  });

  app.get("/api/training-sessions/:managerId", async (req, res) => {
    try {
      const sessions = await storage.getTrainingSessionsByManager(req.params.managerId);
      res.json(sessions);
    } catch (error: any) {
      console.error("Get manager training sessions error:", error?.message || error);
      res.status(500).json({ error: "Failed to get training sessions" });
    }
  });

  return httpServer;
}
