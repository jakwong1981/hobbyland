// backend/src/controllers/alert.controller.ts
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  ALERT_SEVERITIES,
  type ApiResponse,
  type GunplaAlert,
} from '../types/index.js';
import type { AlertService } from '../services/alert.service.js';
import { AppError } from '../utils/app-error.js';

const createAlertSchema = z.object({
  title: z.string().trim().min(1, '請輸入標題').max(120, '標題不可超過 120 字'),
  message: z.string().trim().min(1, '請輸入內容').max(1000, '內容不可超過 1000 字'),
  severity: z.enum(ALERT_SEVERITIES).default('info'),
});

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

function envelope<T>(data: T): ApiResponse<T> {
  return { code: 0, message: 'ok', data, timestamp: new Date().toISOString() };
}

export class AlertController {
  constructor(private readonly service: AlertService) {}

  getLatest = (_req: Request, res: Response): void => {
    res.json(envelope<GunplaAlert | null>(this.service.getLatestActive()));
  };

  getAlerts = (req: Request, res: Response): void => {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid query');
    }
    res.json(envelope<GunplaAlert[]>(this.service.listRecent(parsed.data.limit)));
  };

  postAlert = (req: Request, res: Response): void => {
    const parsed = createAlertSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid alert payload');
    }
    const created = this.service.create(parsed.data);
    res.status(201).json(envelope<GunplaAlert>(created));
  };

  deleteAlert = (req: Request, res: Response): void => {
    const parsed = idParamSchema.safeParse(req.params);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid alert id');
    }
    const deleted = this.service.delete(parsed.data.id);
    if (!deleted) {
      throw new AppError(404, `Alert #${parsed.data.id} not found`);
    }
    res.json(envelope({ id: parsed.data.id, deleted: true }));
  };
}
