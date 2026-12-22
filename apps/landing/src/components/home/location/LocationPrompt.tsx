'use client';
// Shown where the product shelves go until there's a delivery pin (or when
// they fail to load). Opens the header's location picker.
export function LocationPrompt({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <section className="home-section">
      <div className="home-location-card">
        <div>
          <p className="home-location-title">{message ? 'Products could not load' : 'See what’s in stock near you'}</p>
          <p className="home-location-sub">
            {message ?? 'Set your delivery location and we’ll show live prices from shops that deliver to you.'}
          </p>
        </div>
        {onRetry ? (
          <button className="home-pill-button" onClick={onRetry}>Try again</button>
        ) : (
          <button className="home-pill-button" onClick={() => window.dispatchEvent(new Event('gloceries:open-location'))}>
            Set delivery location
          </button>
        )}
      </div>
    </section>
  );
}

export function RailSkeleton() {
  return (
    <section className="home-section" aria-busy="true" aria-label="Loading products">
      <div className="home-skeleton-title" />
      <div className="home-rail-track">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="home-card">
            <div className="home-card-photo home-skeleton" />
            <div className="home-skeleton-line" />
            <div className="home-skeleton-line short" />
          </div>
        ))}
      </div>
    </section>
  );
}
