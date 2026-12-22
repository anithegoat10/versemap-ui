'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { queueStore, signIn } from './queue';
import { FIELD } from './ui';

export default function SignIn() {
  const { auth, error } = queueStore.use((state) => state);
  const [password, setPassword] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setIsSigningIn(true);
    if (await signIn(password)) setPassword('');
    setIsSigningIn(false);
  }

  return (
    <div className="mx-auto max-w-[400px] py-8 md:py-16">
      <h1 className="title text-[42px] leading-[1.05] md:text-[52px]">Review queue</h1>
      {auth === 'checking' ? (
        <p role="status" className="mt-5 text-lg text-muted">
          Checking your session
        </p>
      ) : (
        <form onSubmit={submit} className="mt-7">
          <label htmlFor="admin-password" className="mb-2 block font-semibold">
            Password
          </label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={FIELD}
          />
          {error && (
            <p role="alert" className="mt-3 leading-6 text-alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={isSigningIn} className="btn btn-solid mt-5 w-full">
            {isSigningIn ? 'Signing in' : 'Sign in'}
          </button>
        </form>
      )}
    </div>
  );
}
