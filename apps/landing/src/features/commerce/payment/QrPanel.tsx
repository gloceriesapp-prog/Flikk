'use client';
// The UPI code drawn on our page, from Razorpay's payment link, with its countdown.
import Image from 'next/image';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { UpiQr } from './paymentChoice';

export function QrPanel({
  code,
  total,
  test,
  onRenew,
}: {
  code: UpiQr | 'expired';
  total: string;
  test?: boolean;
  onRenew: () => void;
}) {
  const [image, setImage] = useState({ url: '', data: '' }),
    [now, setNow] = useState(() => Date.now());
  const url = code === 'expired' ? '' : code.url;
  useEffect(() => {
    if (!url) return;
    let active = true;
    void QRCode.toDataURL(url, { width: 440, margin: 1 }).then(
      (data) => active && setImage({ url, data }),
    );
    return () => {
      active = false;
    };
  }, [url]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = code === 'expired' ? 0 : Math.max(0, Math.ceil((code.expiresAt - now) / 1000));
  if (!left)
    return (
      <>
        <p role="alert">This code has expired. Do not scan it.</p>
        <button className="web-primary" onClick={onRenew}>
          Start again
        </button>
      </>
    );
  return (
    <div className="pay-qr">
      {image.url === url && (
        <Image unoptimized src={image.data} alt="UPI payment QR code" width={220} height={220} />
      )}
      <p>
        {test
          ? `Test code for ${total}. It cannot be paid by scanning.`
          : `Scan with any UPI app${total ? ` to pay ${total}` : ''}.`}{' '}
        Expires in {Math.floor(left / 60)}:
        {String(left % 60).padStart(2, '0')}
      </p>
    </div>
  );
}
