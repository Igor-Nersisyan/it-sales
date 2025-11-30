import { z } from "zod";

// Call Analysis Types
export const callAnalysisRequestSchema = z.object({
  content: z.string().min(1, "Content is required"),
  type: z.enum(["text", "audio"]),
});

export type CallAnalysisRequest = z.infer<typeof callAnalysisRequestSchema>;

export interface ChecklistItem {
  passed: boolean;
  comment: string;
}

export interface CallAnalysisResult {
  checklist: {
    greeting: ChecklistItem;
    needsIdentification: ChecklistItem;
    serverNeeds: ChecklistItem;
    objectionHandling: ChecklistItem;
    closingAttempt: ChecklistItem;
  };
  score: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
}

// Proposal Generator Types
export const proposalRequestSchema = z.object({
  companyName: z.string().min(1, "Company name is required"),
  computerCount: z.union([z.number().min(1, "At least 1 computer required"), z.literal("unknown")]),
  serverCount: z.union([z.number().min(0, "Server count must be 0 or more"), z.literal("unknown")]),
  painPoints: z.string().min(10, "Please describe the pain points"),
  mustMention: z.string().optional(),
});

export type ProposalRequest = z.infer<typeof proposalRequestSchema>;

export interface ProposalResult {
  title: string;
  introduction: string;
  problemAnalysis: string;
  solution: string;
  pricing: string;
  benefits: string[];
  conclusion: string;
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

// Chat/Trainer Types
export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;

export const chatRequestSchema = z.object({
  messages: z.array(chatMessageSchema),
  level: z.enum(["level1", "level2", "level3", "level4"]).optional().default("level2"),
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
