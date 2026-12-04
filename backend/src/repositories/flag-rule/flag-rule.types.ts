import type { Prisma } from "@/generated/prisma/client";
import type { FlagRuleModel } from "@/generated/prisma/models";

export type FlagRule = FlagRuleModel;

export interface FlagRuleInput {
  name: string;
  conditions: Prisma.InputJsonValue;
  serveVariantId: number | null;
  rollout: Prisma.InputJsonValue | null;
  bucketBy?: string;
}
