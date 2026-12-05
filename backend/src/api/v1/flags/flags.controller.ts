import type { Request, Response } from "express";

import { getRequestMeta } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";

import * as flagsService from "./flags.service";
import type { CreateFlagBody } from "./flags.types";

export async function postFlag(req: Request, res: Response): Promise<void> {
  const data = await flagsService.createFlag(
    Number(req.params.projectId),
    Number(req.params.entityId),
    req.body as CreateFlagBody,
    getCurrentUser(res).id,
    getRequestMeta(req, res),
  );

  res.status(201).json({ success: true, data, message: "Flag created" });
}
