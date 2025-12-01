import type { Express } from "express";
import { createServer, type Server } from "http";
import OpenAI from "openai";
import multer from "multer";
import { AssemblyAI } from "assemblyai";
import { PROMPTS } from "./prompts";
import { 
  callAnalysisRequestSchema, 
  proposalRequestSchema, 
  scriptRequestSchema,
  chatRequestSchema,
  type CallAnalysisResult,
  type ProposalResult,
  type ScriptResult
} from "@shared/schema";

// Using gpt-4o model for reliability
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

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

const defaultCallAnalysis: CallAnalysisResult = {
  checklist: {
    greeting: false,
    needsIdentification: false,
    serverNeeds: false,
    objectionHandling: false,
    closingAttempt: false,
  },
  score: 5,
  feedback: "Не удалось полностью проанализировать диалог. Попробуйте ещё раз.",
  strengths: ["Диалог был загружен для анализа"],
  improvements: ["Предоставьте более подробный диалог для точного анализа"],
};

const defaultProposal: ProposalResult = {
  title: "Коммерческое предложение",
  introduction: "Благодарим за интерес к нашим услугам.",
  problemAnalysis: "Мы понимаем ваши потребности в IT-обслуживании.",
  solution: "Предлагаем комплексное IT-обслуживание.",
  pricing: "Стоимость рассчитывается индивидуально.",
  benefits: ["Профессиональная поддержка", "Экономия времени", "Надёжность"],
  conclusion: "Свяжитесь с нами для обсуждения деталей.",
};

const defaultScript: ScriptResult = {
  scenarioTitle: "Скрипт продаж",
  objective: "Установить контакт с клиентом",
  steps: [
    { step: 1, title: "Приветствие", script: "Добрый день!", tips: "Будьте вежливы" },
  ],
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

      const { content } = parsed.data;
      
      if (content.length > 50000) {
        return res.status(400).json({ error: "Content too long. Maximum 50,000 characters." });
      }

      const response = await openai.chat.completions.create({
        model: "gpt-4.1",
        messages: [
          { role: "system", content: PROMPTS.callAnalysis.system },
          { role: "user", content: PROMPTS.callAnalysis.user(content) },
        ],
        max_completion_tokens: 2000,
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

      const result: CallAnalysisResult = {
        checklist: {
          greeting: parseChecklistItem(rawResult.checklist?.greeting),
          needsIdentification: parseChecklistItem(rawResult.checklist?.needsIdentification),
          serverNeeds: parseChecklistItem(rawResult.checklist?.serverNeeds),
          objectionHandling: parseChecklistItem(rawResult.checklist?.objectionHandling),
          closingAttempt: parseChecklistItem(rawResult.checklist?.closingAttempt),
        },
        score: Math.max(1, Math.min(10, Number(rawResult.score) || 5)),
        feedback: String(rawResult.feedback || defaultCallAnalysis.feedback),
        strengths: Array.isArray(rawResult.strengths) ? rawResult.strengths.map(String) : defaultCallAnalysis.strengths,
        improvements: Array.isArray(rawResult.improvements) ? rawResult.improvements.map(String) : defaultCallAnalysis.improvements,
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

  // Proposal Generation endpoint
  app.post("/api/generate-proposal", async (req, res) => {
    try {
      const parsed = proposalRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request body", details: parsed.error.format() });
      }

      const response = await openai.chat.completions.create({
        model: "gpt-4.1",
        messages: [
          { role: "system", content: PROMPTS.proposalGeneration.system },
          { role: "user", content: PROMPTS.proposalGeneration.user(parsed.data) },
        ],
        max_completion_tokens: 3000,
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
        title: String(rawResult.title || `Коммерческое предложение для ${parsed.data.companyName}`),
        introduction: String(rawResult.introduction || defaultProposal.introduction),
        problemAnalysis: String(rawResult.problemAnalysis || defaultProposal.problemAnalysis),
        solution: String(rawResult.solution || defaultProposal.solution),
        pricing: String(rawResult.pricing || defaultProposal.pricing),
        benefits: Array.isArray(rawResult.benefits) ? rawResult.benefits.map(String) : defaultProposal.benefits,
        conclusion: String(rawResult.conclusion || defaultProposal.conclusion),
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
        model: "gpt-4.1",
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
        model: "gpt-4.1",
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
        model: "gpt-4.1",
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
            model: "gpt-4.1",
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

  return httpServer;
}
