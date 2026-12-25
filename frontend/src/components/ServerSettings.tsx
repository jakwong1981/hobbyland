// frontend/src/components/ServerSettings.tsx
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { clearApiBase, getApiBase, normalizeApiBase, setApiBase } from '../api/serverConfig';

type TestState =
  | { status: 'idle' }
  | { status: 'testing' }
  | { status: 'ok' }
  | { status: 'failed'; message: string };

const TEST_PATH = '/api/imports/freshness';
const TEST_TIMEOUT_MS = 5000;

async function testServer(base: string): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${base}${TEST_PATH}`, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } finally {
    clearTimeout(timer);
  }
}

export function ServerSettings() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [effectiveBase, setEffectiveBase] = useState(getApiBase);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [test, setTest] = useState<TestState>({ status: 'idle' });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const applyBase = (next: string) => {
    setEffectiveBase(next);
    setError(null);
    setTest({ status: 'idle' });
    // Server changed: reset (not just clear) the cache so every mounted query
    // refetches — clear() empties the cache but leaves mounted observers
    // displaying data from the old server.
    void queryClient.resetQueries();
  };

  const handleSave = () => {
    try {
      applyBase(setApiBase(draft));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const handleReset = () => {
    applyBase(clearApiBase());
    setDraft('');
  };

  const handleTest = async () => {
    let base: string;
    try {
      base = draft.trim() === '' ? effectiveBase : normalizeApiBase(draft);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return;
    }
    setError(null);
    setTest({ status: 'testing' });
    try {
      await testServer(base);
      setTest({ status: 'ok' });
    } catch (e) {
      setTest({ status: 'failed', message: e instanceof Error ? e.message : String(e) });
    }
  };

  const dialog = open
    ? createPortal(
        <div
          className="server-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div
            className="server-panel"
            role="dialog"
            aria-modal="true"
            aria-label="伺服器地址設定"
          >
            <div className="server-panel-header">
              <h2 className="server-panel-title">伺服器地址設定</h2>
              <button
                type="button"
                className="server-close-btn"
                aria-label="關閉"
                onClick={close}
              >
                ×
              </button>
            </div>
            <p className="server-current">
              目前地址：<code>{effectiveBase === '' ? '預設（同源伺服器）' : effectiveBase}</code>
            </p>
            <input
              ref={inputRef}
              className="server-input"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://host:8089"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <div className="server-actions">
              <button
                type="button"
                className="nav-btn"
                onClick={handleTest}
                disabled={test.status === 'testing'}
              >
                {test.status === 'testing' ? '測試中…' : '測試'}
              </button>
              <button type="button" className="nav-btn" onClick={handleSave}>
                儲存
              </button>
              <button type="button" className="nav-btn" onClick={handleReset}>
                重設預設
              </button>
            </div>
            {test.status === 'ok' && <p className="server-test ok">✓ 連線正常</p>}
            {test.status === 'failed' && (
              <p className="server-test failed">✗ 連線失敗：{test.message}</p>
            )}
            {error !== null && <p className="server-test failed">✗ {error}</p>}
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <div className="server-settings">
      <button
        ref={triggerRef}
        type="button"
        className={open ? 'nav-btn active' : 'nav-btn'}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => (open ? close() : setOpen(true))}
      >
        伺服器
      </button>
      {dialog}
    </div>
  );
}
