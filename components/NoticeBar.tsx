'use client';

import { useEffect } from 'react';
import { noticeStore } from '../lib/notice';
import { CloseIcon } from './icons';

export default function NoticeBar() {
  const notice = noticeStore.use((value) => value);

  useEffect(() => {
    if (!notice || notice.isError) return;
    const timer = setTimeout(() => noticeStore.set(null), 8000);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <div
      role={notice?.isError ? 'alert' : 'status'}
      className="pointer-events-none fixed inset-x-4 bottom-[calc(1rem+var(--player))] z-40 flex justify-center"
    >
      {notice && (
        <div
          className={`pointer-events-auto flex max-w-xl items-center gap-2 rounded-[20px] py-2 pr-2 pl-5 text-[15px] leading-5 font-medium text-white shadow-float ${notice.isError ? 'bg-alert' : 'bg-ink'}`}
        >
          <p className="min-w-0 py-2 [overflow-wrap:anywhere]">{notice.text}</p>
          {notice.action && (
            <button
              type="button"
              className="min-h-11 rounded-full px-3 font-semibold underline underline-offset-4"
              onClick={() => {
                noticeStore.set(null);
                notice.action?.run();
              }}
            >
              {notice.action.label}
            </button>
          )}
          <button
            type="button"
            aria-label="Dismiss"
            className="grid size-11 flex-none place-items-center rounded-full"
            onClick={() => noticeStore.set(null)}
          >
            <CloseIcon />
          </button>
        </div>
      )}
    </div>
  );
}
