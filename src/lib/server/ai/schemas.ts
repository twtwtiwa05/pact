/**
 * AI 출력의 JSON 형식. 모델은 이 스키마대로만 답하고, 서버는 받은 뒤 내용 규칙을 한 번 더 검사한다(guard.ts).
 */
import { z } from "zod";

export const AnalysisSchema = z.object({
  deliverables: z.array(z.string()),
  workItems: z.array(
    z.object({
      title: z.string(),
      detail: z.string(),
      effort: z.enum(["S", "M", "L"]),
      dependsOn: z.array(z.number().int()),
    }),
  ),
});
export type AnalysisOutput = z.infer<typeof AnalysisSchema>;

export const IntroTurnSchema = z.object({
  action: z.enum(["ask", "wrap_up"]),
  message: z.string(),
  summary: z
    .object({
      availability: z.string(),
      wants: z.string(),
      avoids: z.string(),
      concerns: z.string(),
      canDoMore: z.string(),
    })
    .nullable(),
});

export const RecheckTurnSchema = z.object({
  action: z.enum(["ask", "wrap_up"]),
  message: z.string(),
  summary: z
    .object({
      progress: z.string(),
      changes: z.string(),
      requests: z.string(),
    })
    .nullable(),
});

export interface TurnOutput {
  action: "ask" | "wrap_up";
  message: string;
  summary: Record<string, string> | null;
}

const AssignmentSchema = z.object({
  workItemId: z.string(),
  ownerName: z.string(),
  due: z.string(),
  reason: z.string(),
});

export const AgreementSchema = z.object({
  preamble: z.string(),
  assignments: z.array(AssignmentSchema),
  rules: z.array(z.string()),
  fallbacks: z.array(z.string()),
});

export const RevisedAgreementSchema = AgreementSchema.extend({
  changes: z.array(z.string()),
});

export interface AgreementOutput {
  preamble: string;
  assignments: { workItemId: string; ownerName: string; due: string; reason: string }[];
  rules: string[];
  fallbacks: string[];
  changes?: string[];
}

export const VentSchema = z.object({
  empathy: z.string(),
  facts: z.array(z.string()),
  translated: z.string(),
  ruleClause: z.string().nullable(),
  ruleMessage: z.string().nullable(),
});
export type VentOutput = z.infer<typeof VentSchema>;
