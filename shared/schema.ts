import { z } from "zod";

// Custom Checklist Configuration Types
export interface ChecklistConfig {
  key: string;
  label: string;
  description: string;
}

export const DEFAULT_CHECKLIST_CONFIG: ChecklistConfig[] = [
  { key: "greeting", label: "Приветствие и представление", description: "представился ли менеджер и назвал ли компанию" },
  { key: "needsIdentification", label: "Выявление потребностей клиента", description: "спросил ли о IT-инфраструктуре, количестве сотрудников, текущих проблемах" },
  { key: "serverNeeds", label: "Уточнение потребности в серверах", description: "спросил ли о серверах, бэкапах, безопасности данных" },
  { key: "objectionHandling", label: "Отработка возражений", description: "как менеджер отработал возражения" },
  { key: "closingAttempt", label: "Попытка закрытия сделки", description: "предложил ли следующий шаг (встречу, КП, демо)" },
];

// Call Analysis Types
export const callAnalysisRequestSchema = z.object({
  content: z.string().min(1, "Content is required"),
  type: z.enum(["text", "audio"]),
  customChecklist: z.array(z.object({
    key: z.string(),
    label: z.string(),
    description: z.string(),
  })).optional(),
});

export type CallAnalysisRequest = z.infer<typeof callAnalysisRequestSchema>;

export interface ChecklistItem {
  passed: boolean;
  comment: string;
}

export interface CallAnalysisResult {
  checklist: Record<string, ChecklistItem>;
  score: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  detailedAnalysis?: {
    communicationStyle: string;
    emotionalTone: string;
    keyMoments: string[];
    missedOpportunities: string[];
    recommendations: string[];
  };
}

// Analysis Chat Types
export const analysisChatRequestSchema = z.object({
  question: z.string().min(1, "Question is required"),
  transcript: z.string().min(1, "Transcript is required"),
  analysisResult: z.any().optional(),
});

export type AnalysisChatRequest = z.infer<typeof analysisChatRequestSchema>;

export interface AnalysisChatResponse {
  answer: string;
}

// Proposal Generator Types
export const proposalRequestSchema = z.object({
  companyName: z.string().min(1, "Укажите название компании"),
  industry: z.string().min(1, "Укажите отрасль"),
  staffCount: z.union([z.number().min(1, "Минимум 1 сотрудник"), z.literal("unknown")]),
  computerCount: z.union([z.number().min(1, "Минимум 1 компьютер"), z.literal("unknown")]),
  serverCount: z.union([z.number().min(0, "Серверов не может быть меньше 0"), z.literal("unknown")]),
  has1C: z.boolean(),
  crmUsed: z.enum(["bitrix24", "amocrm", "мегаплан", "нет", "другое"]),
  painPoints: z.array(z.string()).min(1, "Укажите хотя бы одну проблему"),
  desiredBudget: z.string().optional(),
  keyGoal: z.string().min(1, "Укажите ключевую цель"),
});

export type ProposalRequest = z.infer<typeof proposalRequestSchema>;

export interface ProposalResult {
  slide1_title: string;
  slide1_subtitle: string;
  slide2_main_benefit: string;
  slide2_savings_calculation: string;
  slide3_pain_analysis: string[];
  slide4_recommended_package: string;
  slide4_package_reason: string;
  slide4_monthly_cost: string;
  slide4_yearly_cost: string;
  slide4_crm_options: string;
  slide5_steps: string[];
  slide6_bonuses: string[];
  slide6_guarantees: string[];
  slide7_cta: string;
  slide7_next_steps: string[];
  formal_document: string;
}

// Sales Scripts Types
export const scriptRequestSchema = z.object({
  scenarioType: z.enum(["cold_call", "inbound_lead", "lost_client"]),
  companyDescription: z.string().optional(),
  keyUSPs: z.string().optional(),
  possibleObjections: z.string().optional(),
});

export type ScriptRequest = z.infer<typeof scriptRequestSchema>;

export interface ScriptStep {
  step: number;
  title: string;
  script: string;
  tips: string;
}

export interface ScriptResult {
  scenarioTitle: string;
  objective: string;
  steps: ScriptStep[];
}

// Script Improvement Types
export const scriptImprovementRequestSchema = z.object({
  currentScript: z.string().min(1, "Current script is required"),
  feedback: z.string().optional(),
  instructions: z.string().optional(),
  mode: z.enum(["improve", "feedback", "edit"]),
});

export type ScriptImprovementRequest = z.infer<typeof scriptImprovementRequestSchema>;

export interface ScriptImprovementResponse {
  improvedScript: ScriptResult;
  changes: string[];
}

// Chat/Trainer Types
export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;

export const chatRequestSchema = z.object({
  messages: z.array(chatMessageSchema),
  level: z.enum(["level1", "level2", "level3", "level4"]).optional().default("level2"),
  managerName: z.string().optional(),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export interface ErrorFeedback {
  error: string;
  advice: string;
}

export interface ChatResponse {
  message: string;
  errors?: ErrorFeedback[];
}

// Training Analysis Types
export const trainingAnalysisRequestSchema = z.object({
  messages: z.array(chatMessageSchema),
  level: z.enum(["level1", "level2", "level3", "level4"]),
  managerName: z.string(),
});

export type TrainingAnalysisRequest = z.infer<typeof trainingAnalysisRequestSchema>;

export interface TrainingAnalysisResult {
  overallScore: number;
  summary: string;
  strengths: string[];
  areasToImprove: string[];
  recommendations: string[];
  skillScores: {
    greeting: number;
    needsIdentification: number;
    objectionHandling: number;
    valueProposition: number;
    closing: number;
  };
}

// Manager Types
export interface Manager {
  id: string;
  name: string;
  createdAt: string;
}

export const managerSchema = z.object({
  name: z.string().min(1, "Name is required"),
});

export type InsertManager = z.infer<typeof managerSchema>;

// Training Session Types
export interface TrainingSession {
  id: string;
  managerId: string;
  managerName: string;
  level: string;
  score: number;
  summary: string;
  strengths: string[];
  areasToImprove: string[];
  messageCount: number;
  createdAt: string;
  skillScores: {
    greeting: number;
    needsIdentification: number;
    objectionHandling: number;
    valueProposition: number;
    closing: number;
  };
  isVoiceCall?: boolean;
  duration?: string;
}

// Legacy user types (keeping for compatibility)
export interface User {
  id: string;
  username: string;
  password: string;
}

export interface InsertUser {
  username: string;
  password: string;
}
