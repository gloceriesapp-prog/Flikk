'use client';

import { useEffect, useRef, useState } from 'react';

// Live camera (back camera on phones, webcam on laptops). Falls back to the
// device's own camera/file picker when the browser can't open a stream
// (no permission, no camera, or a non-HTTPS address).
export function CameraCapture({ onShot, onClose, onFallback }: { onShot: (photo: Blob) => void; onClose: () => void; onFallback: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    (navigator.mediaDevices ? navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false }) : Promise.reject(new Error('insecure')))
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (video.current) video.current.srcObject = s;
      })
      .catch((err: Error) => setError(err.message === 'insecure'
        ? 'Camera needs a secure (https) address. Use your device camera instead.'
        : 'Camera is not available here. Allow camera access, or use your device camera instead.'));
    return () => { cancelled = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  function shoot() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext('2d')!.drawImage(v, 0, 0);
    canvas.toBlob((blob) => blob && onShot(blob), 'image/jpeg', 0.92);
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black">
      <div className="relative flex-1">
        <video ref={video} autoPlay playsInline muted onLoadedMetadata={() => setReady(true)} className="h-full w-full object-contain" />
        {/* 10:13 guide = how the photo sits on the app's product card */}
        {ready && <div className="pointer-events-none absolute left-1/2 top-1/2 aspect-[10/13] h-[70%] max-w-[90%] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-white/50" />}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center text-white">
            <p>{error}</p>
            <button onClick={onFallback} className="h-11 rounded-lg bg-white px-5 text-sm font-semibold text-black">Use device camera</button>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between px-6 pt-5 pb-[max(20px,env(safe-area-inset-bottom))]">
        <button onClick={onClose} className="h-11 w-20 rounded-lg text-sm font-medium text-white">Cancel</button>
        <button onClick={shoot} disabled={!ready} aria-label="Take photo"
          className="h-[72px] w-[72px] rounded-full border-4 border-neutral-600 bg-white disabled:opacity-30" />
        <span className="w-20" />
      </div>
    </div>
  );
}
