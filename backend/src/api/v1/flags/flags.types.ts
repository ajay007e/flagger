import type { z } from "zod";

import type { Flag } from "@/repositories/flag";
import type {
  CreateFlagVariantInput,
  FlagVariant,
} from "@/repositories/flag-variant";

import type { createFlagSchema } from "./flags.validator";

export type CreateFlagBody = z.infer<typeof createFlagSchema>;
export type VariantDraft = Pick<CreateFlagVariantInput, "key" | "value">;
export type FlagWithVariants = Flag & { variants: FlagVariant[] };
