// backend/src/config.ts
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

const DEFAULT_DATA_DIR = resolve(import.meta.dirname, '../../data');
const DEFAULT_TLS_CERT_PATH = resolve(import.meta.dirname, '../../certs/server.pem');
const DEFAULT_TLS_KEY_PATH = resolve(import.meta.dirname, '../../certs/server-key.pem');
export const DEFAULT_CORS_ORIGINS = 'capacitor://localhost,https://localhost,http://localhost';
export const DEFAULT_AUTO_SCRAPE_INTERVAL_MS = 6 * 60 * 60 * 1000;

const envBool = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
    if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  }
  return value;
}, z.boolean());

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(8089),
  DATA_DIR: z.string().min(1).default(DEFAULT_DATA_DIR),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CSV_DIR: z.string().optional(),
  // Comma-separated origins allowed to call the API cross-origin. Defaults cover
  // the Capacitor WebView origins (capacitor://localhost on iOS, https://localhost on Android).
  CORS_ORIGINS: z.string().default(DEFAULT_CORS_ORIGINS),
  TLS_CERT_PATH: z.string().min(1).optional(),
  TLS_KEY_PATH: z.string().min(1).optional(),
  ADMIN_TOKEN: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().min(1).optional(),
  ),
  AUTO_SCRAPE_ENABLED: envBool.default(true),
  AUTO_SCRAPE_INTERVAL_MS: z.coerce.number().int().min(60_000).default(DEFAULT_AUTO_SCRAPE_INTERVAL_MS),
});

export type AppConfig = z.infer<typeof envSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const config = envSchema.parse(env);
  // Fall back to the repo's ./certs directory (populated by scripts/generate-cert.sh)
  // so `pnpm dev` serves HTTPS without extra env setup once a certificate exists.
  if (!config.TLS_CERT_PATH && !config.TLS_KEY_PATH
    && existsSync(DEFAULT_TLS_CERT_PATH) && existsSync(DEFAULT_TLS_KEY_PATH)) {
    config.TLS_CERT_PATH = DEFAULT_TLS_CERT_PATH;
    config.TLS_KEY_PATH = DEFAULT_TLS_KEY_PATH;
  }
  return config;
}
