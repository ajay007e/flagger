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

export interface FlagPageOptions {
  includeDeleted: boolean;
  search?: string;
  skip: number;
  take: number;
}
