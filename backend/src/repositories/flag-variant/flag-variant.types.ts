import type { Prisma } from "@/generated/prisma/client";
import type { FlagVariantModel } from "@/generated/prisma/models";

export type FlagVariant = FlagVariantModel;

export interface CreateFlagVariantInput {
  flagId: number;
  key: string;
  value: Prisma.InputJsonValue;
}

export interface FlagVariantUsage {
  environments: number;
  rules: number;
}
