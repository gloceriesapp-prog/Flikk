'use client';

import { ArrowDown, ArrowUp } from '@/components/icons';
import { Toggle } from '../home-content/Fields';
import type { PageBlock } from './blocks';

const TYPE_LABELS = { section: 'Section', builtin: 'Built into the app', row: 'Cards' } as const;

interface Props {
  blocks: PageBlock[];
  selectedId: string;
  onSelect: (id: string) => void;
  onMove: (index: number, by: number) => void;
  onMoveChild: (block: PageBlock, index: number, by: number) => void;
  onToggle: (block: PageBlock, visible: boolean) => void;
  onToggleChild: (id: string, visible: boolean) => void;
  onRemove: (id: string) => void;
}

function Arrows({ first, last, label, onMove }: { first: boolean; last: boolean; label: string; onMove: (by: number) => void }) {
  return <>
    <button type="button" disabled={first} onClick={() => onMove(-1)} className="disabled:opacity-20" aria-label={`Move ${label} up`}><ArrowUp size={14} className="inline-block" /> Up</button>
    <button type="button" disabled={last} onClick={() => onMove(1)} className="disabled:opacity-20" aria-label={`Move ${label} down`}><ArrowDown size={14} className="inline-block" /> Down</button>
  </>;
}

/** The page from top to bottom, as the app shows it. */
export function BlockList({ blocks, selectedId, onSelect, onMove, onMoveChild, onToggle, onToggleChild, onRemove }: Props) {
  return (
    <ol className="space-y-2">
      {blocks.map((block, index) => (
        <li key={block.id} className={`rounded-xl border p-3 ${selectedId === block.id ? 'border-blue-200 bg-blue-50' : 'border-slate-100'}`}>
          <button type="button" onClick={() => onSelect(block.id)} className="w-full text-left">
            <span className={`block text-sm font-semibold ${block.hidden ? 'text-slate-400' : 'text-slate-800'}`}>{index + 1}. {block.label}</span>
            <span className="mt-1 block text-xs text-slate-400">{TYPE_LABELS[block.type]} · {block.hidden ? 'hidden' : 'visible'}</span>
            {block.note ? <span className="mt-1 block text-xs text-amber-700">{block.note}</span> : null}
          </button>
          <div className="mt-2 flex items-center gap-3 text-xs text-slate-500">
            <Arrows first={index === 0} last={index === blocks.length - 1} label={block.label} onMove={(by) => onMove(index, by)} />
            <Toggle label="Visible" checked={!block.hidden} onChange={(visible) => onToggle(block, visible)} />
            {block.type !== 'builtin' && <button type="button" onClick={() => onRemove(block.id)} className="ml-auto text-red-500">Remove</button>}
          </div>
          {block.children?.map((section, i) => (
            <div key={section.id} className={`mt-2 rounded-lg border p-2 ${selectedId === section.id ? 'border-blue-200 bg-white' : 'border-slate-100'}`}>
              <button type="button" onClick={() => onSelect(section.id)} className={`w-full text-left text-sm ${section.enabled ? 'text-slate-800' : 'text-slate-400'}`}>{section.title || section.kind}</button>
              <div className="mt-1 flex items-center gap-3 text-xs text-slate-500">
                <Arrows first={i === 0} last={i === block.children!.length - 1} label={section.title || section.kind} onMove={(by) => onMoveChild(block, i, by)} />
                <Toggle label="Visible" checked={section.enabled} onChange={(visible) => onToggleChild(section.id, visible)} />
                <button type="button" onClick={() => onRemove(section.id)} className="ml-auto text-red-500">Remove</button>
              </div>
            </div>
          ))}
        </li>
      ))}
    </ol>
  );
}
