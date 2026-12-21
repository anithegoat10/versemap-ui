import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { AdminApiResponse } from './types';

const COOKIE_NAME = 'versemap_admin';
const SESSION_SECONDS = 60 * 60 * 12;
const MIN_PASSWORD_LENGTH = 16;
const MIN_SECRET_LENGTH = 32;

export function adminError(error: string, status: number): NextResponse<AdminApiResponse> {
  return NextResponse.json({ error }, { status });
}

function readConfig(): { password: string; secret: string } | null {
  const password = process.env.ADMIN_PASSWORD ?? '';
  const secret = process.env.ADMIN_SESSION_SECRET ?? '';
  if (password.length < MIN_PASSWORD_LENGTH || secret.length < MIN_SECRET_LENGTH) return null;
  return { password, secret };
}

function configError() {
  return adminError(
    `Admin login is not configured. Set ADMIN_PASSWORD (at least ${MIN_PASSWORD_LENGTH} characters) and ADMIN_SESSION_SECRET (at least ${MIN_SECRET_LENGTH}), then restart or redeploy.`,
    500
  );
}

/** Hashing first gives timingSafeEqual the equal lengths it requires. */
function safeEqual(a: string, b: string): boolean {
  const hash = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

function sign(expiresAt: string, secret: string): string {
  return createHmac('sha256', secret).update(`admin:${expiresAt}`).digest('hex');
}

/** Returns null when the request is signed in, otherwise the response to send. */
export async function requireAdmin(): Promise<NextResponse<AdminApiResponse> | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value ?? '';
  const config = readConfig();
  if (!config) return configError();

  const [expiresAt = '', signature = ''] = token.split('.');
  const valid = safeEqual(signature, sign(expiresAt, config.secret)) && Date.now() < Number(expiresAt);
  return valid ? null : adminError('Sign in to continue.', 401);
}

// shortcut: no attempt limit, the 16-character minimum carries it; add one if the admin gets more users
export async function signIn(password: string, secure: boolean) {
  const config = readConfig();
  if (!config) return configError();
  if (!safeEqual(password, config.password)) return adminError('Incorrect password.', 401);

  const expiresAt = String(Date.now() + SESSION_SECONDS * 1000);
  (await cookies()).set(COOKIE_NAME, `${expiresAt}.${sign(expiresAt, config.secret)}`, {
    httpOnly: true,
    secure,
    sameSite: 'strict',
    path: '/api/admin',
    maxAge: SESSION_SECONDS,
  });
  return NextResponse.json({});
}

export async function signOut() {
  (await cookies()).delete({ name: COOKIE_NAME, path: '/api/admin' });
  return NextResponse.json({});
}
