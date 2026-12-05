import { BOOLEAN_VARIANTS } from "./flags.constants";
import type {
  CreateFlagBody,
  FlagWithVariants,
  VariantDraft,
} from "./flags.types";

export function buildVariants(body: CreateFlagBody): VariantDraft[] {
  return body.type === "boolean" ? [...BOOLEAN_VARIANTS] : body.variants;
}

export function flagAuditShape(flag: FlagWithVariants) {
  return {
    entityId: flag.entityId,
    key: flag.key,
    name: flag.name,
    description: flag.description,
    type: flag.type,
    deletedAt: flag.deletedAt,
    variants: flag.variants.map(({ id, key, value }) => ({ id, key, value })),
  };
}
