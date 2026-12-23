'use client';

import { Copy, Send } from '@/components/icons';
import { toast } from '@/components/ui/Toast';

export function CopyLink({ link, name }: { link: string; name?: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy', link);
    }
  }
  const text = encodeURIComponent(`Order groceries, veg, fish & chicken from local shops on Gloceries: ${link}`);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 rounded-xl border border-border bg-accent px-3 py-2">
        <span className="min-w-0 flex-1 truncate font-mono text-sm text-ink">{link}</span>
        <button type="button" className="btn btn-ghost" onClick={copy} aria-label={`Copy link${name ? ` for ${name}` : ''}`}>
          <Copy size={16} /> Copy
        </button>
      </div>
      <a className="btn btn-secondary self-start" href={`https://wa.me/?text=${text}`} target="_blank" rel="noopener noreferrer">
        <Send size={16} /> Share on WhatsApp
      </a>
    </div>
  );
}
