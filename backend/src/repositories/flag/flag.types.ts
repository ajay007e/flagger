import type { FlagModel } from "@/generated/prisma/models";

export type Flag = FlagModel;

export interface CreateFlagInput {
  entityId: number;
  key: string;
  name: string;
  description: string | null;
  type: Flag["type"];
  updatedBy: number | null;
}

export interface UpdateFlagInput {
  name?: string;
  description?: string | null;
  updatedBy: number;
}

export interface FlagScopeClause {
  projectId?: number;
  entityId?: number;
}

export type FlagScope = "all" | FlagScopeClause[];

export interface FlagPageOptions {
  scope: FlagScope;
  includeDeleted: boolean;
  search?: string;
  type?: Flag["type"];
  skip: number;
  take: number;
}
