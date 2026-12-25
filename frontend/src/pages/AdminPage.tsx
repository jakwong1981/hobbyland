// frontend/src/pages/AdminPage.tsx
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createAlert, deleteAlert, fetchAlerts } from '../api/alert.api';
import { GunplaAlertBanner } from '../components/GunplaAlertBanner';
import { ALERT_LIST_KEY, LATEST_ALERT_KEY } from '../hooks/useGunplaAlert';
import { ALERT_SEVERITIES, type AlertSeverity, type GunplaAlert } from '../types';

const SEVERITY_OPTION_LABEL: Record<AlertSeverity, string> = {
  info: '一般消息 (Info)',
  warning: '重要通知 (Warning)',
  urgent: '緊急公告 (Urgent)',
};

const TIMESTAMP_FORMAT = new Intl.DateTimeFormat('zh-HK', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : TIMESTAMP_FORMAT.format(date);
}

export function AdminPage() {
  const queryClient = useQueryClient();
  const [token, setToken] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [severity, setSeverity] = useState<AlertSeverity>('info');
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const trimmedToken = token.trim();

  const historyQuery = useQuery({
    queryKey: [...ALERT_LIST_KEY, trimmedToken],
    queryFn: () => fetchAlerts(trimmedToken),
    enabled: false,
    retry: false,
  });

  const invalidateAlerts = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: LATEST_ALERT_KEY }),
      queryClient.invalidateQueries({ queryKey: ALERT_LIST_KEY }),
    ]);
  };

  const publishMutation = useMutation({
    mutationFn: () => createAlert({ title: title.trim(), message: message.trim(), severity }, trimmedToken),
    onSuccess: async (created) => {
      setTitle('');
      setMessage('');
      setFormError(null);
      setStatusMessage(`已發布最新消息：${created.title}`);
      await invalidateAlerts();
      if (trimmedToken !== '') {
        void historyQuery.refetch();
      }
    },
    onError: (err) => {
      setStatusMessage(null);
      setFormError(err instanceof Error ? err.message : '發布失敗');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteAlert(id, trimmedToken),
    onSuccess: async () => {
      setFormError(null);
      setStatusMessage('已移除公告');
      await invalidateAlerts();
      void historyQuery.refetch();
    },
    onError: (err) => {
      setStatusMessage(null);
      setFormError(err instanceof Error ? err.message : '刪除失敗');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    if (trimmedToken === '') {
      setFormError('請先輸入管理員權杖 (Admin Token)');
      return;
    }
    if (title.trim() === '' || message.trim() === '') {
      setFormError('請輸入標題及內容');
      return;
    }
    setFormError(null);
    publishMutation.mutate();
  };

  const previewAlert: GunplaAlert | null =
    title.trim() !== '' || message.trim() !== ''
      ? {
          id: 0,
          title: title.trim() || '（標題預覽）',
          message: message.trim() || '（內容預覽）',
          severity,
          isActive: true,
          createdAt: new Date().toISOString(),
        }
      : null;

  return (
    <section className="admin-page">
      <h2>管理員公告設定</h2>
      <p className="admin-sub">發布後，最新消息會自動顯示於主頁（格價表）頂部，並只顯示 2 小時內建立的消息。</p>

      <form onSubmit={handleSubmit} className="admin-form">
        <label>
          管理員權杖 (Admin Token)
          <input
            type="password"
            autoComplete="off"
            placeholder="輸入 ADMIN_TOKEN"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        </label>
        <label>
          公告等級
          <select value={severity} onChange={(e) => setSeverity(e.target.value as AlertSeverity)}>
            {ALERT_SEVERITIES.map((level) => (
              <option key={level} value={level}>
                {SEVERITY_OPTION_LABEL[level]}
              </option>
            ))}
          </select>
        </label>
        <label>
          標題
          <input
            type="text"
            maxLength={120}
            placeholder="例如：RG 2.0 剛多拉補貨通知"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label>
          內容
          <textarea
            rows={4}
            maxLength={1000}
            placeholder="輸入最新高達消息、補貨情報或優惠提醒…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </label>
        <div className="admin-actions">
          <button type="submit" className="admin-submit-btn" disabled={publishMutation.isPending}>
            {publishMutation.isPending ? '發布中…' : '發布最新消息'}
          </button>
          <button
            type="button"
            className="nav-btn"
            disabled={trimmedToken === '' || historyQuery.isFetching}
            onClick={() => void historyQuery.refetch()}
          >
            {historyQuery.isFetching ? '載入中…' : '載入歷史公告'}
          </button>
        </div>
      </form>

      {statusMessage && <p className="status success">{statusMessage}</p>}
      {formError && <p className="status error">{formError}</p>}
      {historyQuery.isError && (
        <p className="status error">
          無法載入歷史公告：{historyQuery.error instanceof Error ? historyQuery.error.message : '未知錯誤'}
        </p>
      )}

      {previewAlert && (
        <div className="admin-preview">
          <p className="admin-section-label">即時預覽</p>
          <GunplaAlertBanner alert={previewAlert} dismissible={false} />
        </div>
      )}

      {historyQuery.data && (
        <div className="admin-history">
          <p className="admin-section-label">歷史公告（最近 {historyQuery.data.length} 則）</p>
          {historyQuery.data.length === 0 ? (
            <p className="empty-state">暫時冇任何公告紀錄。</p>
          ) : (
            <ul className="admin-history-list">
              {historyQuery.data.map((item) => (
                <li
                  key={item.id}
                  className={`admin-history-item${item.isActive ? '' : ' inactive'}`}
                >
                  <div className="admin-history-body">
                    <div className="admin-history-meta">
                      <span className={`alert-severity-badge alert-chip-${item.severity}`}>
                        {item.severity.toUpperCase()}
                      </span>
                      <time dateTime={item.createdAt}>{formatTime(item.createdAt)}</time>
                      {!item.isActive && <span className="admin-history-status">已下架</span>}
                    </div>
                    <strong>{item.title}</strong>
                    <p>{item.message}</p>
                  </div>
                  {item.isActive && (
                    <button
                      type="button"
                      className="nav-btn admin-delete-btn"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(item.id)}
                    >
                      下架
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
