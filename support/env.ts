import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });

const port = (name: string, fallback: number) => Number(process.env[name] || fallback);

export const env = {
  userUrl: process.env.USER_URL || `http://localhost:${port('USER_PORT', 13000)}`,
  adminUrl: process.env.ADMIN_URL || `http://localhost:${port('ADMIN_PORT', 13001)}`,
  beUrl: process.env.BE_URL || `http://localhost:${port('BE_PORT', 18080)}`,
  smsUrl: process.env.SMS_URL || `http://localhost:${port('SMS_PORT', 19999)}`,
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: port('DB_PORT', 15432),
    user: process.env.DB_USER || 'maru',
    password: process.env.DB_PASSWORD || 'maru',
    database: process.env.DB_NAME || 'maru',
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: port('REDIS_PORT', 16379),
    password: process.env.REDIS_PASSWORD || 'maru',
  },
  skipReset: process.env.E2E_SKIP_RESET === '1',
  evidence: (process.env.E2E_EVIDENCE || 'retain-on-failure') as 'on' | 'retain-on-failure',
  /** 공용 ADMIN 계정 (globalSetup 이 만든다). 로컬 전용 테스트 값 */
  admin: { phoneNumber: '01099990000', password: 'Admin1234!', name: '관리자' },
  authDir: path.resolve(__dirname, '..', 'playwright', '.auth'),
};

export const adminStorageState = path.join(env.authDir, 'admin.json');
export const phaseFile = path.join(env.authDir, 'phase-first.json');
