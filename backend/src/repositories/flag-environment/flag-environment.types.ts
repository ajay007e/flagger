import type {
  EnvironmentModel,
  FlagEnvironmentModel,
} from "@/generated/prisma/models";

export type FlagEnvironment = FlagEnvironmentModel;

export interface CreateFlagEnvironmentInput {
  flagId: number;
  environmentId: number;
  enabled: boolean;
  defaultVariantId: number;
  offVariantId: number;
}

export interface UpdateFlagEnvironmentInput {
  enabled?: boolean;
  defaultVariantId?: number;
  offVariantId?: number;
  version?: number;
}

export type FlagEnvironmentWithEnvironment = FlagEnvironment & {
  environment: Pick<EnvironmentModel, "key" | "name">;
};
