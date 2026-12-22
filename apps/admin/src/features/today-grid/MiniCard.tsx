'use client';

// Web copy of the app's bento card (apps/customer .../today-grid/components):
// borderless white, generous rounded corners, centred titles and bottom
// artwork. The main card retains its price and curved blue offer cap.
interface MiniCardProps {
  title: string;
  tag: string;
  line: string;
  accent: string;
  tagText: string;
  images?: string[];
  width?: number;
  height?: number;
  hero?: boolean;
  price?: { amount: number; mrp: number | null };
}

const LEAD = /^(up\s*to|from|starting\s+(?:from|at)|landed|order\s+by|picked)\s+(.+)$/i;
function Pill({ tag, hero = false }: { tag: string; hero?: boolean }) {
  const m = LEAD.exec(tag.trim());
  const caption = `${m ? `${m[1]} ` : ''}${(m ? m[2] : tag).replace(/%\s*off\b/i, '% OFF')}`;
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: hero ? 30 : 18,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: hero ? '#FFFFFF' : '#64748B',
        fontWeight: 600,
        fontSize: hero ? 11 : 10,
      }}
    >
      {hero && (
        <svg
          width="100%"
          height="30"
          viewBox="0 0 120 30"
          preserveAspectRatio="none"
          style={{ position: 'absolute', inset: 0 }}
        >
          <path d="M0 0H120V15Q60 43 0 15Z" fill="#155DFC" />
        </svg>
      )}
      <span
        style={{
          position: 'relative',
          padding: '0 8px',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {caption}
      </span>
    </div>
  );
}

export function MiniCard({
  title,
  tag,
  images = [],
  width = 120,
  height = 166,
  hero = false,
  price,
}: MiniCardProps) {
  const mrp = price && price.mrp != null && price.mrp > price.amount ? price.mrp : null;
  return (
    <div style={{ background: '#D4E0FB', padding: 12, borderRadius: 20 }}>
      <div
        style={{
          width,
          height,
          boxSizing: 'border-box',
          background: '#FFFFFF',
          borderRadius: 22,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          fontFamily: 'Gilroy, system-ui, sans-serif',
          textAlign: 'center',
        }}
      >
        {hero && <Pill tag={tag} hero />}
        <div
          style={{
            color: '#17314D',
            fontWeight: 700,
            fontSize: Math.max(13, Math.round(width * 0.125)),
            lineHeight: 1.15,
            padding: '10px 8px 0',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            overflowWrap: 'anywhere',
          }}
        >
          {title}
        </div>
        {!hero && <Pill tag={tag} />}
        {hero && price && (
          <div style={{ marginTop: 2, display: 'flex', borderRadius: 999, overflow: 'hidden' }}>
            {mrp != null && (
              <s
                style={{
                  background: '#474A40',
                  color: 'rgba(255,255,255,.8)',
                  fontSize: 10,
                  fontWeight: 600,
                  padding: '1px 4px',
                }}
              >
                ₹{mrp}
              </s>
            )}
            <span
              style={{
                background: '#E2E175',
                color: '#111715',
                fontWeight: 700,
                fontSize: 13,
                padding: '1px 4px',
              }}
            >
              ₹{price.amount}
            </span>
          </div>
        )}
        {/* One image across the foot, full card width, flush with the bottom edge. */}
        <div
          style={{
            flex: 1,
            width: '100%',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            minHeight: 0,
            paddingTop: 6,
          }}
        >
          {images[0] && (
            // eslint-disable-next-line @next/next/no-img-element -- product photo URLs from Storage, preview only
            <img
              src={images[0]}
              alt=""
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                objectPosition: 'bottom center',
                display: 'block',
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
