'use client';
import { useEffect, useRef } from 'react';
import { SignIn } from '../SignIn';
import { useWebSession } from '../auth/WebSessionProvider';
export function LoginDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { profile, reload } = useWebSession();
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    node?.querySelector('input')?.focus();
    return () => {
      node?.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="gl-header-login web-commerce"
      aria-label="Sign in to Gloceries"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialog.current) {
          const rect = dialog.current.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            onClose();
        }
      }}
    >
      <div data-lenis-prevent>
        <button
          type="button"
          className="gl-header-login-close"
          aria-label="Close login"
          onClick={onClose}
        >
          ×
        </button>
        <div className="gl-header-login-brand">
          Gloceries<span>Local shops. One familiar account.</span>
        </div>
        <SignIn
          initialProfile={profile}
          onSignedIn={() => {
            void reload();
            onClose();
          }}
        />
      </div>
    </dialog>
  );
}
