'use client';
import Image from 'next/image';
import { CloseIcon } from '@/components/icons/iconly';
import { FooterAppBadges } from '@/components/footer/FooterAppBadges';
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
      <div className="gl-login-grid">
        <div className="gl-login-art">
          <p className="gl-login-brand">Gloceries</p>
          <h2>
            Your local shops,
            <br />
            <span>at your door</span>
          </h2>
          <div className="gl-login-photo" aria-hidden="true">
            <Image src="/images/cat_morning_needs.jpg" alt="" fill sizes="430px" className="object-cover" />
          </div>
        </div>
        <div className="gl-login-side">
          <button type="button" className="gl-header-login-close" aria-label="Close login" onClick={onClose}>
            <CloseIcon size={20} />
          </button>
          <SignIn
            title={
              <>
                Sign in to explore <span className="gl-login-accent">more</span>
              </>
            }
            initialProfile={profile}
            onSignedIn={() => {
              void reload();
              onClose();
            }}
          />
          <div className="gl-login-app">
            <p>Order faster with the Gloceries app</p>
            <FooterAppBadges className="flex flex-wrap items-center justify-center gap-2.5" />
          </div>
        </div>
      </div>
    </dialog>
  );
}
