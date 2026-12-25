// backend/src/services/alert.service.ts
import type { AlertRepository } from '../repositories/alert.repository.js';
import type { CreateGunplaAlertInput, GunplaAlert } from '../types/index.js';

export const ALERT_MAX_AGE_MS = 2 * 60 * 60 * 1000;

export class AlertService {
  constructor(private readonly repo: AlertRepository) {}

  getLatestActive(): GunplaAlert | null {
    const sinceIso = new Date(Date.now() - ALERT_MAX_AGE_MS).toISOString();
    return this.repo.findLatestActive(sinceIso);
  }

  listRecent(limit = 20): GunplaAlert[] {
    return this.repo.findRecent(limit);
  }

  create(input: CreateGunplaAlertInput): GunplaAlert {
    return this.repo.create(
      input.title.trim(),
      input.message.trim(),
      input.severity,
      new Date().toISOString(),
    );
  }

  delete(id: number): boolean {
    return this.repo.deactivate(id);
  }
}
