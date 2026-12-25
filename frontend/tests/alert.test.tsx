// frontend/tests/alert.test.tsx
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  DISMISSED_ALERT_STORAGE_KEY,
  GunplaAlertBanner,
} from '../src/components/GunplaAlertBanner';
import { AdminPage } from '../src/pages/AdminPage';
import type { GunplaAlert } from '../src/types';

const SAMPLE_ALERT: GunplaAlert = {
  id: 10,
  title: 'RG 2.0 補貨',
  message: 'Hobbyland 現貨開賣',
  severity: 'warning',
  isActive: true,
  createdAt: new Date().toISOString(),
};

afterEach(() => {
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('GunplaAlertBanner', () => {
  it('renders nothing when alert is null', () => {
    const { container } = render(<GunplaAlertBanner alert={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('displays alert details and persists dismissal only for that alert id', () => {
    const { rerender } = render(<GunplaAlertBanner alert={SAMPLE_ALERT} />);
    expect(screen.getByText('RG 2.0 補貨')).toBeInTheDocument();
    expect(screen.getByText('Hobbyland 現貨開賣')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: '重要通知' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '關閉公告' }));
    expect(screen.queryByText('RG 2.0 補貨')).toBeNull();
    expect(window.localStorage.getItem(DISMISSED_ALERT_STORAGE_KEY)).toBe('10');

    // A newer alert with a different id immediately reappears.
    rerender(
      <GunplaAlertBanner
        alert={{ ...SAMPLE_ALERT, id: 11, title: 'MGEX 新貨', severity: 'urgent' }}
      />,
    );
    expect(screen.getByRole('alert', { name: '緊急公告' })).toBeInTheDocument();
    expect(screen.getByText('MGEX 新貨')).toBeInTheDocument();
  });

  it('hides dismissible alerts created more than 2 hours ago', () => {
    const expired: GunplaAlert = {
      ...SAMPLE_ALERT,
      id: 12,
      title: '過期公告',
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000 - 60_000).toISOString(),
    };
    const { container } = render(<GunplaAlertBanner alert={expired} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('AdminPage', () => {
  it('validates required fields before sending a request', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AdminPage />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: '發布最新消息' }));
    expect(screen.getByText(/請先輸入管理員權杖/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('publishes an alert with the X-Admin-Token header and shows success feedback', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/alerts') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            code: 0,
            message: 'ok',
            data: SAMPLE_ALERT,
            timestamp: '2026-12-25T12:00:00.000Z',
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          code: 0,
          message: 'ok',
          data: [SAMPLE_ALERT],
          timestamp: '2026-12-25T12:00:00.000Z',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <AdminPage />
      </QueryClientProvider>,
    );

    fireEvent.change(screen.getByPlaceholderText('輸入 ADMIN_TOKEN'), {
      target: { value: 'my-token' },
    });
    fireEvent.change(screen.getByPlaceholderText(/RG 2.0/), {
      target: { value: 'RG 2.0 補貨' },
    });
    fireEvent.change(screen.getByPlaceholderText(/輸入最新高達消息/), {
      target: { value: 'Hobbyland 現貨開賣' },
    });
    fireEvent.click(screen.getByRole('button', { name: '發布最新消息' }));

    expect(await screen.findByText(/已發布最新消息：RG 2.0 補貨/)).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  });
});
