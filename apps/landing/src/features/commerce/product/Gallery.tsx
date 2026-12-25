'use client';
import Image from 'next/image';
import { useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons/iconly';

/** One large photo with a row of thumbnails when the product has more than one. */
export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [picked, setPicked] = useState(0);
  const current = Math.min(picked, Math.max(images.length - 1, 0));
  const show = (index: number) => setPicked((index + images.length) % images.length);
  return (
    <div className="pdp-gallery">
      <div className="pdp-photo">
        {images[current] ? (
          <Image src={images[current]} alt={name} fill priority sizes="(max-width:800px) 100vw, 480px" className="object-contain p-4" />
        ) : (
          <span>{name.slice(0, 1)}</span>
        )}
      </div>
      {images.length > 1 && (
        <div className="pdp-strip">
          <button type="button" className="pdp-arrow" aria-label="Previous photo" onClick={() => show(current - 1)}>
            <ChevronLeftIcon size={18} />
          </button>
          <ul>
            {images.map((src, index) => (
              <li key={src}>
                <button type="button" aria-label={`Photo ${index + 1} of ${images.length}`} aria-current={index === current} onClick={() => show(index)}>
                  <Image src={src} alt="" fill sizes="64px" className="object-contain p-1" />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="pdp-arrow" aria-label="Next photo" onClick={() => show(current + 1)}>
            <ChevronRightIcon size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
