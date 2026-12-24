// The home banner: full width of the screen on phones and of the page column on
// desktop. Text, link, colour and picture come from the admin layout.
import Image from 'next/image';
import Link from 'next/link';
import { DEFAULT_BANNER, type WebBlock } from '../../../../../../packages/home-content/webHome.js';

const DEFAULT_PHOTO = '/images/cat_morning_needs.jpg';

export function HeroBanner({ banner }: { banner: WebBlock }) {
  return (
    <Link
      href={banner.link ?? DEFAULT_BANNER.link}
      className="home-hero"
      style={{ ['--banner-bg' as string]: banner.bg ?? DEFAULT_BANNER.bg }}
    >
      <div className="home-hero-photo">
        <Image
          src={banner.imageUrl || DEFAULT_PHOTO}
          // Uploaded pictures are served as they are; only the built-in one is resized.
          unoptimized={Boolean(banner.imageUrl)}
          alt=""
          fill
          sizes="(max-width:768px) 60vw, 600px"
          className="object-cover"
        />
      </div>
      <div className="home-hero-copy">
        {banner.eyebrow && <span className="home-hero-eyebrow">{banner.eyebrow}</span>}
        <h2>{banner.title}</h2>
        {banner.subtitle && <p>{banner.subtitle}</p>}
        {banner.buttonLabel && <span className="home-hero-cta">{banner.buttonLabel}</span>}
      </div>
    </Link>
  );
}
