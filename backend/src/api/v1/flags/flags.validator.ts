import { z } from "zod";

import { paginationQuerySchema } from "@/lib/pagination";

import {
  FLAG_DESCRIPTION_MAX_LENGTH,
  FLAG_KEY_MAX_LENGTH,
  FLAG_KEY_PATTERN,
  FLAG_NAME_MAX_LENGTH,
  JSON_VALUE_MAX_BYTES,
  STRING_VALUE_MAX_LENGTH,
  VARIANTS_MAX,
  VARIANTS_MIN,
} from "./flags.constants";

const key = z
  .string()
  .trim()
  .min(1, "is required")
  .max(FLAG_KEY_MAX_LENGTH, `must be at most ${FLAG_KEY_MAX_LENGTH} characters`)
  .regex(
    FLAG_KEY_PATTERN,
    "must use lowercase letters, numbers and dashes only",
  );

const name = z
  .string()
  .trim()
  .min(1, "is required")
  .max(
    FLAG_NAME_MAX_LENGTH,
    `must be at most ${FLAG_NAME_MAX_LENGTH} characters`,
  );

const description = z
  .string()
  .trim()
  .max(
    FLAG_DESCRIPTION_MAX_LENGTH,
    `must be at most ${FLAG_DESCRIPTION_MAX_LENGTH} characters`,
  )
  .nullable()
  .transform((value) => (value === "" ? null : value));

const base = {
  key,
  name,
  description: description.optional().transform((value) => value ?? null),
};

const stringValue = z
  .string()
  .max(
    STRING_VALUE_MAX_LENGTH,
    `must be at most ${STRING_VALUE_MAX_LENGTH} characters`,
  );

const jsonValue = z
  .union([z.record(z.string(), z.json()), z.array(z.json())], {
    error: "must be an object or array",
  })
  .refine(
    (value) =>
      Buffer.byteLength(JSON.stringify(value), "utf8") <= JSON_VALUE_MAX_BYTES,
    `must be at most ${JSON_VALUE_MAX_BYTES} bytes`,
  );

function variants<T extends z.ZodType>(value: T) {
  return z
    .array(z.strictObject({ key, value }))
    .min(VARIANTS_MIN, `needs at least ${VARIANTS_MIN} variants`)
    .max(VARIANTS_MAX, `allows at most ${VARIANTS_MAX} variants`)
    .refine((items) => {
      const keys = (items as { key: string }[]).map((item) => item.key);
      return new Set(keys).size === keys.length;
    }, "variant keys must be unique");
}

// strictObject: a boolean flag that sends `variants` is rejected.
export const createFlagSchema = z.discriminatedUnion("type", [
  z.strictObject({ ...base, type: z.literal("boolean") }),
  z.strictObject({
    ...base,
    type: z.literal("string"),
    variants: variants(stringValue),
  }),
  z.strictObject({
    ...base,
    type: z.literal("number"),
    variants: variants(z.number()),
  }),
  z.strictObject({
    ...base,
    type: z.literal("json"),
    variants: variants(jsonValue),
  }),
]);

export const flagCollectionParamsSchema = z.object({
  projectId: z.coerce.number().int().positive(),
  entityId: z.coerce.number().int().positive(),
});

export const flagParamsSchema = flagCollectionParamsSchema.extend({
  flagId: z.coerce.number().int().positive(),
});

export const listFlagsQuerySchema = paginationQuerySchema.extend({
  search: z
    .string()
    .trim()
    .max(
      FLAG_NAME_MAX_LENGTH,
      `must be at most ${FLAG_NAME_MAX_LENGTH} characters`,
    )
    .optional()
    .transform((value) => value || undefined),
  type: z.enum(["boolean", "string", "number", "json"]).optional(),
  includeDeleted: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});

// strictObject: `type`, `key` and unknown fields are validation errors.
export const updateFlagSchema = z
  .strictObject({
    name: name.optional(),
    description: description.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "at least one field is required",
  });
