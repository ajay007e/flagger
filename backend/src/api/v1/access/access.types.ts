import type { z } from "zod";

import type { availableAccessQuerySchema } from "./access.validator";

export interface AvailableItem {
  id: number;
  key: string;
  name: string;
  description?: string | null;
}

export interface AvailableProject extends AvailableItem {
  /** Only set when the list is filtered by permission. */
  entities?: AvailableItem[];
}

export interface AvailableAccess {
  projects: AvailableProject[];
  environments: AvailableItem[];
}

export type AvailableAccessQuery = z.infer<typeof availableAccessQuerySchema>;
