// frontend/src/components/GunplaAlertBanner.tsx
import { useState } from 'react';
import type { AlertSeverity, GunplaAlert } from '../types';

export const DISMISSED_ALERT_STORAGE_KEY = 'hobbyland:dismissed-alert-id';
export const ALERT_MAX_AGE_MS = 2 * 60 * 60 * 1000;

function isWithinMaxAge(iso: string): boolean {
  const createdMs = new Date(iso).getTime();
  if (Number.isNaN(createdMs)) return false;
  return Date.now() - createdMs <= ALERT_MAX_AGE_MS;
}

const SEVERITY_LABEL: Record<AlertSeverity, string> = {
  info: '最新消息',
  warning: '重要通知',
  urgent: '緊急公告',
};

const TIMESTAMP_FORMAT = new Intl.DateTimeFormat('zh-HK', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function formatAlertTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : TIMESTAMP_FORMAT.format(date);
}

function readDismissedId(): number | null {
  try {
    const raw = window.localStorage.getItem(DISMISSED_ALERT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeDismissedId(id: number): void {
  try {
    window.localStorage.setItem(DISMISSED_ALERT_STORAGE_KEY, String(id));
  } catch {
    // Ignore storage failures in private browsing modes.
  }
}

interface Props {
  alert: GunplaAlert | null | undefined;
  dismissible?: boolean;
}

export function GunplaAlertBanner({ alert, dismissible = true }: Props) {
  const [dismissedId, setDismissedId] = useState<number | null>(readDismissedId);

  if (!alert) return null;
  if (dismissible && !isWithinMaxAge(alert.createdAt)) return null;
  if (dismissible && dismissedId === alert.id) return null;

  const handleDismiss = () => {
    writeDismissedId(alert.id);
    setDismissedId(alert.id);
  };

  return (
    <aside
      className={`alert-banner alert-${alert.severity}`}
      role={alert.severity === 'urgent' ? 'alert' : 'status'}
      aria-label={SEVERITY_LABEL[alert.severity]}
    >
      <div className="alert-banner-content">
        <div className="alert-banner-meta">
          <span className="alert-severity-badge">{SEVERITY_LABEL[alert.severity]}</span>
          <time className="alert-timestamp" dateTime={alert.createdAt}>
            {formatAlertTime(alert.createdAt)}
          </time>
        </div>
        <h3 className="alert-title">{alert.title}</h3>
        <p className="alert-message">{alert.message}</p>
      </div>
      {dismissible && (
        <button
          type="button"
          className="alert-dismiss-btn"
          aria-label="關閉公告"
          onClick={handleDismiss}
        >
          ×
        </button>
      )}
    </aside>
  );
}
