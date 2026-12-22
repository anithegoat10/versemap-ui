'use client';

import { useEffect, useRef } from 'react';

interface ConfirmDialogProps {
  title: string;
  body: string;
  action: string;
  onConfirm: () => void;
  onClose: () => void;
}

/** Mounted while open. Escape and the backdrop cancel it. */
export default function ConfirmDialog({ title, body, action, onConfirm, onClose }: ConfirmDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    // A stray Return must not confirm.
    cancel.current?.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="confirm-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current.close();
      }}
      className="m-auto w-[min(460px,calc(100%-40px))] rounded-[28px] p-0 shadow-float backdrop:bg-ink/40"
    >
      <div className="p-7">
        <h2 id="confirm-title" className="title text-[28px] leading-[1.15]">
          {title}
        </h2>
        <p className="mt-3 leading-6 text-muted">{body}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              onConfirm();
              dialog.current?.close();
            }}
            className="btn btn-solid"
          >
            {action}
          </button>
          <button ref={cancel} type="button" onClick={() => dialog.current?.close()} className="btn btn-line">
            Cancel
          </button>
        </div>
      </div>
    </dialog>
  );
}
