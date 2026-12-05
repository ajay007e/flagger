export const FLAG_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const FLAG_KEY_MAX_LENGTH = 50;
export const FLAG_NAME_MAX_LENGTH = 100;
export const FLAG_DESCRIPTION_MAX_LENGTH = 500;

export const VARIANTS_MIN = 2;
export const VARIANTS_MAX = 20;
export const STRING_VALUE_MAX_LENGTH = 1000;
export const JSON_VALUE_MAX_BYTES = 10 * 1024;

export const BOOLEAN_VARIANTS = [
  { key: "true", value: true },
  { key: "false", value: false },
] as const;

export const FLAG_RESOURCE_TYPE = "flag";
export const FLAG_ACTIONS = {
  CREATED: "flag.created",
  UPDATED: "flag.updated",
  DELETED: "flag.deleted",
  RESTORED: "flag.restored",
} as const;
