'use client';
import Image from 'next/image';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';

export function HomeSectionHeadingFields({
  title,
  subtitle,
  imageUrl,
  showSeeAll,
  onChange,
  onUploadingChange,
}: {
  title: string;
  subtitle?: string | null;
  imageUrl?: string;
  showSeeAll: boolean;
  onChange: (patch: { heading_image_url?: string; heading_see_all?: boolean }) => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  return (
    <div className="space-y-3 rounded-xl bg-[#F8FAFC] p-4">
      <div className="flex flex-wrap items-start gap-4">
        <div>
          <p className="mb-2 text-xs font-medium text-muted">Heading image (beside title)</p>
          <ProductImageUpload
            imageUrl={imageUrl}
            bucket="appsui"
            label="Add heading image"
            small
            onChange={(url) => onChange({ heading_image_url: url })}
            onUploadingChange={onUploadingChange}
          />
        </div>
        <div className="min-w-0 flex-1 space-y-3 pt-1">
          <p className="text-xs text-muted">
            Upload a square image for the left side of this section’s title. The wide section banner
            below is separate.
          </p>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={showSeeAll}
              onChange={(event) => onChange({ heading_see_all: event.target.checked })}
            />
            Show See all beside the title
          </label>
          <p className="text-xs text-muted">
            Uses this section’s existing collection. No link appears when a collection is
            unavailable.
          </p>
          {imageUrl && (
            <button
              type="button"
              className="text-xs font-medium text-red-600"
              onClick={() => onChange({ heading_image_url: '' })}
            >
              Remove heading image
            </button>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 rounded-xl bg-white p-3">
        {imageUrl && (
          <Image
            unoptimized
            src={imageUrl}
            width={44}
            height={44}
            alt=""
            className="h-11 w-11 shrink-0 rounded-xl bg-gradient-to-b from-[#ECECF5] to-[#B4B8CD] object-contain object-bottom"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="break-words text-xl font-bold leading-6 text-[#293242]">{title}</p>
          {subtitle && (
            <p className="break-words text-sm leading-[18px] text-[#64708A]">{subtitle}</p>
          )}
        </div>
        {showSeeAll && (
          <span className="shrink-0 text-base font-semibold text-[#174EA6]">See all</span>
        )}
      </div>
      <p className="text-xs text-muted">
        Use the page’s Save button to save the heading with this section.
      </p>
    </div>
  );
}
