/**
 * Every machine-readable error code the API can return.
 * Later stories add their own here (for example FORBIDDEN, LAST_ADMIN).
 * Keep in sync with frontend/shared/constants.ts.
 */
export const ERROR_CODES = {
  UNAUTHENTICATED: "UNAUTHENTICATED",
  SESSION_EXPIRED: "SESSION_EXPIRED",
  PASSWORD_CHANGE_REQUIRED: "PASSWORD_CHANGE_REQUIRED",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  CONFLICT: "CONFLICT",
  FORBIDDEN: "FORBIDDEN",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  INTERNAL_ERROR: "INTERNAL_ERROR",
  LAST_ADMIN: "LAST_ADMIN",
  VERSION_CONFLICT: "VERSION_CONFLICT",
  VARIANT_IN_USE: "VARIANT_IN_USE",
  FLAG_HAS_ENVIRONMENTS: "FLAG_HAS_ENVIRONMENTS",
  FLAG_NOT_DELETED: "FLAG_NOT_DELETED",
  FLAG_ENABLED: "FLAG_ENABLED",
} as const;

/** Default HTTP status for each code. */
export const ERROR_STATUS = {
  UNAUTHENTICATED: 401,
  SESSION_EXPIRED: 401,
  PASSWORD_CHANGE_REQUIRED: 403,
  NOT_FOUND: 404,
  VALIDATION_ERROR: 400,
  CONFLICT: 409,
  FORBIDDEN: 403,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
  LAST_ADMIN: 409,
  VERSION_CONFLICT: 409,
  VARIANT_IN_USE: 409,
  FLAG_HAS_ENVIRONMENTS: 409,
  FLAG_NOT_DELETED: 409,
  FLAG_ENABLED: 409,
} as const satisfies Record<keyof typeof ERROR_CODES, number>;

/** Safe default message for each code. */
export const DEFAULT_ERROR_MESSAGES = {
  UNAUTHENTICATED: "Authentication required",
  SESSION_EXPIRED: "Your session has expired. Please log in again.",
  PASSWORD_CHANGE_REQUIRED: "You must change your password before continuing",
  NOT_FOUND: "Resource not found",
  VALIDATION_ERROR: "Invalid request",
  CONFLICT: "Already exists",
  FORBIDDEN: "You do not have permission to do this",
  SERVICE_UNAVAILABLE: "Service is temporarily unavailable.",
  INTERNAL_ERROR: "Something went wrong",
  LAST_ADMIN: "At least one active admin must remain",
  VERSION_CONFLICT: "This was changed by someone else. Reload and try again.",
  VARIANT_IN_USE: "Variant is in use",
  FLAG_HAS_ENVIRONMENTS: "Flag still has environments",
  FLAG_NOT_DELETED: "Flag must be deleted first",
  FLAG_ENABLED: "Flag is enabled",
} as const satisfies Record<keyof typeof ERROR_CODES, string>;
