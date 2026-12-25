'use client';
// "Scan QR to pay": a covered box with Generate QR, then the code in the same place.
import { money } from '../Bill';
import type { useCheckout } from '../checkout/useCheckout';
import { QrPanel } from './QrPanel';

const APPS = ['GPay', 'PhonePe', 'Paytm'];

export function UpiQrBox({
  checkout,
  ready,
  onGenerate,
}: {
  checkout: ReturnType<typeof useCheckout>;
  ready: boolean;
  onGenerate: () => void;
}) {
  const { busy, prepared, error, openPrepared, cancelPrepared, testPay } = checkout;
  return (
    <div className="pay-upi" aria-live="polite">
      <h3>Scan QR to pay</h3>
      <p>Use any UPI app on your phone to scan and pay</p>
      <ul className="pay-apps">
        {APPS.map((app) => (
          <li key={app}>{app}</li>
        ))}
        <li>or others</li>
      </ul>
      {prepared?.qr ? (
        <>
          <QrPanel
            code={prepared.qr}
            total={money(prepared.amount)}
            test={prepared.test}
            onRenew={cancelPrepared}
          />
          {prepared.test && prepared.qr !== 'expired' && (
            <div className="pay-sim">
              <button
                className="web-primary"
                disabled={prepared.paying}
                onClick={() => void testPay('success')}
              >
                {prepared.paying ? 'Confirming…' : 'Simulate successful payment'}
              </button>
              <button
                className="web-secondary"
                disabled={prepared.paying}
                onClick={() => void testPay('failure')}
              >
                Simulate failed payment
              </button>
            </div>
          )}
        </>
      ) : (
        // A plain pattern, not a code: nothing here can be scanned.
        <div className="pay-qrbox">
          {prepared && !prepared.paying ? (
            <button className="web-primary" onClick={() => void openPrepared()}>
              Show QR code
            </button>
          ) : (
            <button className="web-primary" disabled={!ready || Boolean(prepared)} onClick={onGenerate}>
              {busy || prepared ? 'Generating…' : 'Generate QR'}
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="web-error" role="alert">
          {error}
        </p>
      )}
      {prepared && (
        <button className="web-link" onClick={cancelPrepared}>
          Cancel and choose another method
        </button>
      )}
    </div>
  );
}
