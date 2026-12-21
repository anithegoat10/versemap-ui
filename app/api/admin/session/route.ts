import type { NextRequest } from 'next/server';
import { adminError, signIn, signOut } from '../../../../lib/adminAuth';

export async function POST(req: NextRequest) {
  let body: { password?: unknown } | null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  if (typeof body?.password !== 'string') return adminError('Enter a password.', 400);
  return signIn(body.password, req.nextUrl.protocol === 'https:');
}

export async function DELETE() {
  return signOut();
}
