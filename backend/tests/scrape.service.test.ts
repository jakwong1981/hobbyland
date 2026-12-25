// backend/tests/scrape.service.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AUTO_SCRAPE_INTERVAL_MS, loadConfig } from '../src/config.js';
import { ScrapeService } from '../src/services/scrape.service.js';

describe('ScrapeService scheduler', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('defaults AUTO_SCRAPE_INTERVAL_MS to 6 hours and enables auto-scrape', () => {
    const config = loadConfig({ NODE_ENV: 'production' });
    expect(config.AUTO_SCRAPE_ENABLED).toBe(true);
    expect(config.AUTO_SCRAPE_INTERVAL_MS).toBe(DEFAULT_AUTO_SCRAPE_INTERVAL_MS);
    expect(config.AUTO_SCRAPE_INTERVAL_MS).toBe(6 * 60 * 60 * 1000);

    const disabled = loadConfig({ NODE_ENV: 'production', AUTO_SCRAPE_ENABLED: 'false' });
    expect(disabled.AUTO_SCRAPE_ENABLED).toBe(false);
  });

  it('triggers start() on each interval and stops cleanly on stopScheduler()', () => {
    const service = new ScrapeService('/nonexistent-script.sh');
    const startSpy = vi.spyOn(service, 'start').mockReturnValue({
      state: 'completed',
      startedAt: null,
      finishedAt: null,
      exitCode: 0,
    });

    service.startScheduler(6 * 60 * 60 * 1000);
    expect(startSpy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(6 * 60 * 60 * 1000);
    expect(startSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(6 * 60 * 60 * 1000);
    expect(startSpy).toHaveBeenCalledTimes(2);

    service.stopScheduler();
    vi.advanceTimersByTime(12 * 60 * 60 * 1000);
    expect(startSpy).toHaveBeenCalledTimes(2);
  });

  it('skips a scheduled tick when a scrape job is already running', () => {
    const service = new ScrapeService('/nonexistent-script.sh');
    vi.spyOn(service, 'getStatus').mockReturnValue({
      state: 'running',
      startedAt: new Date().toISOString(),
      finishedAt: null,
      exitCode: null,
    });
    // Force internal running state via prototype access for unit testing overlap guard.
    (service as unknown as { state: string }).state = 'running';
    const startSpy = vi.spyOn(service, 'start');

    service.startScheduler(60_000);
    vi.advanceTimersByTime(60_000);
    expect(startSpy).not.toHaveBeenCalled();

    service.stopScheduler();
  });

  it('catches errors from start() without throwing out of the interval', () => {
    const service = new ScrapeService('/nonexistent-script.sh');
    const startSpy = vi.spyOn(service, 'start').mockImplementation(() => {
      throw new Error('script missing');
    });

    service.startScheduler(60_000);
    expect(() => vi.advanceTimersByTime(60_000)).not.toThrow();
    expect(startSpy).toHaveBeenCalledTimes(1);

    service.stopScheduler();
  });
});
