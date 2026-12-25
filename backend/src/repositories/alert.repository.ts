// backend/src/repositories/alert.repository.ts
import type { DatabaseSync } from '../db/client.js';
import type { AlertSeverity, GunplaAlert } from '../types/index.js';

interface AlertDbRow {
  id: number;
  title: string;
  message: string;
  severity: AlertSeverity;
  is_active: number;
  created_at: string;
}

function mapRow(row: AlertDbRow): GunplaAlert {
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    severity: row.severity,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
  };
}

export class AlertRepository {
  constructor(private readonly db: DatabaseSync) {}

  create(title: string, message: string, severity: AlertSeverity, createdAt: string): GunplaAlert {
    const result = this.db
      .prepare(
        `INSERT INTO gunpla_alerts (title, message, severity, is_active, created_at)
         VALUES (?, ?, ?, 1, ?)`,
      )
      .run(title, message, severity, createdAt);
    const id = Number(result.lastInsertRowid);
    return { id, title, message, severity, isActive: true, createdAt };
  }

  findLatestActive(sinceIso?: string): GunplaAlert | null {
    const row = (
      sinceIso
        ? this.db
            .prepare(
              `SELECT id, title, message, severity, is_active, created_at
               FROM gunpla_alerts
               WHERE is_active = 1 AND created_at >= ?
               ORDER BY created_at DESC, id DESC
               LIMIT 1`,
            )
            .get(sinceIso)
        : this.db
            .prepare(
              `SELECT id, title, message, severity, is_active, created_at
               FROM gunpla_alerts
               WHERE is_active = 1
               ORDER BY created_at DESC, id DESC
               LIMIT 1`,
            )
            .get()
    ) as AlertDbRow | undefined;
    return row ? mapRow(row) : null;
  }

  findRecent(limit: number): GunplaAlert[] {
    const rows = this.db
      .prepare(
        `SELECT id, title, message, severity, is_active, created_at
         FROM gunpla_alerts
         ORDER BY created_at DESC, id DESC
         LIMIT ?`,
      )
      .all(limit) as unknown as AlertDbRow[];
    return rows.map(mapRow);
  }

  deactivate(id: number): boolean {
    const result = this.db
      .prepare(`UPDATE gunpla_alerts SET is_active = 0 WHERE id = ? AND is_active = 1`)
      .run(id);
    return result.changes > 0;
  }
}
