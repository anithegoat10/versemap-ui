'use client';

import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { LIMITS, PLACE_KINDS, readSuggestion } from './suggestion';
import type { FieldErrors, SuggestApiResponse } from './suggestion';

export interface PinOption {
  id: string;
  label: string;
  city: string;
}

type FieldName = keyof FieldErrors;

const FIELD =
  'w-full border border-line bg-white px-5 py-3 text-base leading-6 placeholder:text-muted aria-invalid:border-alert';
const TYPES = [
  { id: 'landmark', label: 'Suggest a landmark' },
  { id: 'correction', label: 'Report a mistake' },
] as const;

interface SuggestFormProps {
  pins: PinOption[];
  /** Opens the form as a report about this landmark. */
  pinId?: string | null;
}

/** "Spot an error?" on a landmark page leads here with ?pin=. */
export function PrefilledForm({ pins }: { pins: PinOption[] }) {
  const pinId = useSearchParams().get('pin');
  return <SuggestForm key={pinId} pins={pins} pinId={pinId} />;
}

export default function SuggestForm({ pins, pinId = null }: SuggestFormProps) {
  const form = useRef<HTMLFormElement>(null);
  const [type, setType] = useState<'landmark' | 'correction'>(pinId ? 'correction' : 'landmark');
  const [fields, setFields] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<'open' | 'sending' | 'sent'>('open');

  function showProblems(problems: FieldErrors) {
    setFields(problems);
    const first = [...(form.current?.elements ?? [])].find((element) => (element as HTMLInputElement).name in problems);
    (first as HTMLElement | undefined)?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = { type, ...Object.fromEntries(new FormData(event.currentTarget)) };
    setError(null);
    const result = readSuggestion(body);
    if ('fields' in result) return showProblems(result.fields);

    setFields({});
    setStatus('sending');
    try {
      const res = await fetch('/api/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const answer: SuggestApiResponse = await res.json().catch(() => ({}));
      if (res.ok) return setStatus('sent');
      setError(`${answer.error ?? 'Your suggestion could not be sent. Try again in a few minutes.'} (HTTP ${res.status})`);
      if (answer.fields) showProblems(answer.fields);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    }
    setStatus('open');
  }

  if (status === 'sent') {
    return (
      <div role="status" className="self-start rounded-[28px] bg-mist p-7 md:p-10">
        <h2 className="title text-[34px] leading-[1.1]">Thank you</h2>
        <p className="mt-3 max-w-[46ch] text-lg leading-7 text-muted">
          {type === 'landmark'
            ? 'Your landmark is waiting for review. It appears on the map once it has been checked.'
            : 'Your report is waiting for review. We will check the landmark and correct it.'}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => setStatus('open')} className="btn btn-solid">
            Send another
          </button>
          <Link href="/explore" className="btn btn-line">
            Explore the map
          </Link>
        </div>
      </div>
    );
  }

  /** Links a field to its message. */
  const describe = (name: FieldName, hint?: string) => ({
    id: `suggest-${name}`,
    name,
    'aria-required': name !== 'sourceUrl',
    'aria-invalid': name in fields,
    'aria-describedby': name in fields ? `suggest-${name}-error` : hint ? `suggest-${name}-hint` : undefined,
  });
  const cities = [...new Set(pins.map((pin) => pin.city))];

  return (
    <form
      ref={form}
      noValidate
      onSubmit={submit}
      onChange={(event) => {
        const { name } = event.target as unknown as HTMLInputElement;
        if (name in fields) setFields(Object.fromEntries(Object.entries(fields).filter(([field]) => field !== name)));
      }}
      className="self-start rounded-[28px] p-5 shadow-float md:p-8"
    >
      <div role="group" aria-label="What to send" className="flex flex-wrap gap-2.5">
        {TYPES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === type}
            onClick={() => {
              setType(id);
              setFields({});
              setError(null);
            }}
            className="min-h-11 rounded-full border border-line px-4.5 font-medium hover:bg-mist aria-pressed:border-plaque aria-pressed:bg-plaque aria-pressed:font-semibold aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>

      {/* A trap for bots. Hidden from people, screen readers and the Tab key. */}
      <div aria-hidden="true" className="absolute left-[-9999px]">
        <label>
          Leave this empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div key={type} className="mt-7 grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
        {type === 'landmark' ? (
          <>
            <Field name="place" label="Place name" error={fields.place} isWide>
              <input {...describe('place')} maxLength={LIMITS.place} autoComplete="off" className={`${FIELD} rounded-full`} />
            </Field>
            <Field name="category" label="Kind of place" error={fields.category} isWide>
              <select {...describe('category')} defaultValue="" className="select min-h-[50px] w-full min-w-0 rounded-full border-line aria-invalid:border-alert">
                <option value="" disabled>
                  Choose one
                </option>
                {Object.entries(PLACE_KINDS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field name="artist" label="Artist" error={fields.artist}>
              <input {...describe('artist')} maxLength={LIMITS.artist} autoComplete="off" className={`${FIELD} rounded-full`} />
            </Field>
            <Field name="song" label="Song or album" error={fields.song}>
              <input {...describe('song')} maxLength={LIMITS.song} autoComplete="off" className={`${FIELD} rounded-full`} />
            </Field>
            <Field name="address" label="Street address" error={fields.address}>
              <input {...describe('address')} maxLength={LIMITS.address} autoComplete="off" className={`${FIELD} rounded-full`} />
            </Field>
            <Field name="city" label="City" error={fields.city}>
              <input {...describe('city')} maxLength={LIMITS.city} autoComplete="off" className={`${FIELD} rounded-full`} />
            </Field>
          </>
        ) : (
          <Field name="pinId" label="Landmark" error={fields.pinId} isWide>
            <select {...describe('pinId')} defaultValue={pins.some((pin) => pin.id === pinId) ? (pinId ?? '') : ''} className="select min-h-[50px] w-full min-w-0 rounded-full border-line aria-invalid:border-alert">
              <option value="" disabled>
                {pins.length ? 'Choose the landmark' : 'The list could not load. Reload the page.'}
              </option>
              {cities.map((city) => (
                <optgroup key={city} label={city}>
                  {pins
                    .filter((pin) => pin.city === city)
                    .map((pin) => (
                      <option key={pin.id} value={pin.id}>
                        {pin.label}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </Field>
        )}
        <Field
          name="why"
          label={type === 'landmark' ? 'Why it matters' : 'What is wrong'}
          hint={type === 'landmark' ? 'What happened here, and which song or record it belongs to.' : 'Tell us what it should say instead.'}
          error={fields.why}
          isWide
        >
          <textarea {...describe('why', 'hint')} maxLength={LIMITS.why} rows={5} className={`${FIELD} field-sizing-content min-h-[140px] rounded-[20px]`} />
        </Field>
        <Field name="sourceUrl" label="Source link" hint="Optional. An article, interview or photo that backs it up." error={fields.sourceUrl} isWide>
          <input
            {...describe('sourceUrl', 'hint')}
            type="url"
            inputMode="url"
            placeholder="https://"
            maxLength={LIMITS.sourceUrl}
            autoComplete="off"
            className={`${FIELD} rounded-full`}
          />
        </Field>
      </div>

      {error && (
        <p role="alert" className="mt-6 leading-6 font-medium text-alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={status === 'sending'} className="btn btn-solid mt-7 w-full sm:w-auto sm:min-w-48">
        {status === 'sending' ? 'Sending' : type === 'landmark' ? 'Send suggestion' : 'Send report'}
      </button>
    </form>
  );
}

interface FieldProps {
  name: FieldName;
  label: string;
  hint?: string;
  error?: string;
  isWide?: boolean;
  children: React.ReactNode;
}

function Field({ name, label, hint, error, isWide = false, children }: FieldProps) {
  return (
    <div className={`min-w-0 ${isWide ? 'sm:col-span-2' : ''}`}>
      <label htmlFor={`suggest-${name}`} className="mb-2 block font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`suggest-${name}-error`} className="mt-1.5 text-[15px] leading-6 text-alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`suggest-${name}-hint`} className="mt-1.5 text-[15px] leading-6 text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
