/**
 * 테스트 데이터 준비·초기화에 쓰는 저수준 도구 (DB / Redis / 가짜 SMS).
 * UI 로 검증하지 않을 "전제 조건" 만 여기서 만든다. 검증 대상 동작은 UI 나 공개 API 로 실행한다.
 */
import net from 'net';
import { Client } from 'pg';
import { env } from './env';

// ---------------------------------------------------------------- Postgres
export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const client = new Client(env.db);
  await client.connect();
  try {
    const res = await client.query(text, params);
    return res.rows as T[];
  } finally {
    await client.end();
  }
}

/** 스키마는 두고 데이터만 비운다 (시퀀스도 1부터). */
export async function truncateAll() {
  const tables = await sql<{ tablename: string }>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`,
  );
  if (tables.length === 0) throw new Error('스키마가 없습니다. infra/seed 가 적용됐는지 확인하세요.');
  await sql(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`);
}

// ---------------------------------------------------------------- Redis (의존성 없이 RESP 로 직접)
export function redis(...args: string[]): Promise<string> {
  const encode = (parts: string[]) =>
    `*${parts.length}\r\n` + parts.map((p) => `$${Buffer.byteLength(p)}\r\n${p}\r\n`).join('');
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(env.redis.port, env.redis.host);
    let buf = '';
    let replies = 0;
    socket.setTimeout(5000, () => socket.destroy(new Error('redis timeout')));
    socket.on('connect', () => socket.write(encode(['AUTH', env.redis.password]) + encode(args)));
    socket.on('data', (d) => {
      buf += d.toString();
      replies = buf.split('\r\n').filter((l) => /^[+\-:$*]/.test(l)).length;
      if (replies >= 2) {
        socket.end();
        const last = buf.split('\r\n').filter(Boolean).slice(1).join('\n');
        if (last.startsWith('-')) reject(new Error(last));
        else resolve(last);
      }
    });
    socket.on('error', reject);
  });
}

// ---------------------------------------------------------------- 가짜 SMS 문자함
export type Sms = { at: string; to: string; from: string; text: string };

export async function smsOutbox(to?: string): Promise<Sms[]> {
  const res = await fetch(`${env.smsUrl}/outbox${to ? `?to=${to}` : ''}`);
  return (await res.json()) as Sms[];
}

export async function clearSms() {
  await fetch(`${env.smsUrl}/outbox`, { method: 'DELETE' });
}

/** SMS 장애 재현. to 를 주면 그 번호로 가는 문자만 실패 (병렬 테스트에 영향 없음) */
export async function setSmsFailure(fail: boolean, to?: string) {
  await fetch(`${env.smsUrl}/mode`, { method: 'PUT', body: JSON.stringify({ fail, to }) });
}

/** 가장 최근 문자에서 6자리 인증번호를 꺼낸다. 발송은 비동기가 아니지만 여유를 두고 폴링. */
export async function latestCode(phone: string, timeoutMs = 5000): Promise<string> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const list = await smsOutbox(phone);
    const m = list.length ? list[list.length - 1].text.match(/\d{6}/) : null;
    if (m) return m[0];
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`인증번호 문자 없음: ${phone}`);
}

// ---------------------------------------------------------------- 고유 테스트 데이터
let last = 0;
/**
 * 테스트마다 겹치지 않는 휴대전화 번호 (010 + 8자리).
 * - 시간(ms) 기반 + 같은 프로세스 안에서는 단조 증가 + 마지막 자리는 worker 번호
 * - rate limit 이 전화번호 단위라서 테스트끼리 번호를 공유하면 서로 영향을 준다. 그래서 반드시 고유해야 함
 */
export function uniquePhone(): string {
  const worker = Number(process.env.TEST_PARALLEL_INDEX || 0) % 10;
  last = Math.max(last + 1, Math.floor(Date.now() / 10));
  const body = String(last % 1e7).padStart(7, '0') + String(worker);
  return `010${body}`;
}
