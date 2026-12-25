// backend/src/middleware/admin-auth.middleware.ts
import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/app-error.js';

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

export function requireAdminToken(adminToken: string | undefined) {
  const expectedDigest = adminToken ? digest(adminToken) : null;

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!expectedDigest) {
      next(new AppError(503, 'ADMIN_TOKEN is not configured'));
      return;
    }
    const header = req.get('x-admin-token');
    if (!header || header.trim() === '') {
      next(new AppError(401, 'Missing admin token'));
      return;
    }
    const suppliedDigest = digest(header.trim());
    if (!timingSafeEqual(expectedDigest, suppliedDigest)) {
      next(new AppError(401, 'Invalid admin token'));
      return;
    }
    next();
  };
}
