export interface FailureInfo {
  errorType: string;
  code?: string | number;
  status?: number;
}

export function describeFailure(error: unknown): FailureInfo {
  if (!(error instanceof Error)) {
    return { errorType: "NonError" };
  }

  const { code, status } = error as { code?: unknown; status?: unknown };

  return {
    errorType: error.name,
    code:
      typeof code === "string" || typeof code === "number" ? code : undefined,
    status: typeof status === "number" ? status : undefined,
  };
}
