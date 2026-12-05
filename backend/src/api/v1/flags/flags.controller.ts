import type { Request, Response } from "express";

import { getRequestMeta } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";

import * as flagsService from "./flags.service";
import type {
  CreateFlagBody,
  ListFlagsQuery,
  UpdateFlagBody,
} from "./flags.types";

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

export async function getFlags(req: Request, res: Response): Promise<void> {
  const data = await flagsService.listFlags(
    Number(req.params.projectId),
    Number(req.params.entityId),
    req.query as unknown as ListFlagsQuery,
    getCurrentUser(res),
  );

  res.json({ success: true, data });
}

export async function getFlag(req: Request, res: Response): Promise<void> {
  const data = await flagsService.getFlag(
    Number(req.params.projectId),
    Number(req.params.entityId),
    Number(req.params.flagId),
    getCurrentUser(res),
  );

  res.json({ success: true, data });
}

export async function patchFlag(req: Request, res: Response): Promise<void> {
  const data = await flagsService.updateFlag(
    Number(req.params.projectId),
    Number(req.params.entityId),
    Number(req.params.flagId),
    req.body as UpdateFlagBody,
    getCurrentUser(res).id,
    getRequestMeta(req, res),
  );

  res.json({ success: true, data });
}

export async function deleteFlag(req: Request, res: Response): Promise<void> {
  await flagsService.deleteFlag(
    Number(req.params.projectId),
    Number(req.params.entityId),
    Number(req.params.flagId),
    getCurrentUser(res),
    getRequestMeta(req, res),
  );

  res.json({ success: true, message: "Flag deleted" });
}

export async function postRestoreFlag(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await flagsService.restoreFlag(
    Number(req.params.projectId),
    Number(req.params.entityId),
    Number(req.params.flagId),
    getCurrentUser(res),
    getRequestMeta(req, res),
  );

  res.json({ success: true, data, message: "Flag restored" });
}
