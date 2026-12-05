import type { z } from "zod";

import type { FlagCapabilities } from "@/lib/authorization";
import type { Flag } from "@/repositories/flag";
import type {
  CreateFlagVariantInput,
  FlagVariant,
} from "@/repositories/flag-variant";

import type {
  createFlagSchema,
  listFlagsQuerySchema,
  updateFlagSchema,
} from "./flags.validator";

export type CreateFlagBody = z.infer<typeof createFlagSchema>;
export type VariantDraft = Pick<CreateFlagVariantInput, "key" | "value">;
export type FlagWithVariants = Flag & { variants: FlagVariant[] };

export type ListFlagsQuery = z.infer<typeof listFlagsQuerySchema>;
export type FlagListItem = Flag & { capabilities: FlagCapabilities };

export interface FlagEnvironmentSummary {
  environmentId: number;
  environmentKey: string;
  environmentName: string;
  enabled: boolean;
  defaultVariantId: number;
  offVariantId: number;
  version: number;
}

export type FlagDetail = FlagListItem & {
  variants: FlagVariant[];
  environments: FlagEnvironmentSummary[];
};

export type UpdateFlagBody = z.infer<typeof updateFlagSchema>;
