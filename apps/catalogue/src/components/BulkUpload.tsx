'use client';

// Bulk upload: CSV or JSON + photo folder -> preview -> upload, three at a time. The
// rows and finished photo links are kept in this browser, so a closed tab or a
// lost connection continues where it stopped (choose the photos again).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { checkRows, COLUMNS, DEFAULT_STOCK, failureReport, fileKey, jsonTemplate, photoNames, productKey, readFile, type BulkProduct, type Column, type ExistingProduct, type Row } from '@/lib/bulk';
import { photoCache, runQueue, withRetry } from '@/lib/bulkRun';
import { decodeUtf8, toCsv } from '@/lib/csv';
import { AddJson } from './AddJson';
import { download, droppedFiles, send, shrinkPhoto } from './bulkFiles';
import { api, type Options } from './types';

const DRAFT = 'catalogue.bulk.draft';
const SENT = 'catalogue.bulk.photos';
const PAGE = 50;
const button = 'h-10 rounded-lg border border-line px-3 text-sm disabled:opacity-30';
const primary = 'h-11 rounded-lg bg-fg px-4 text-sm font-semibold text-black disabled:opacity-30';
const photoId = (file: File) => `${file.name}|${file.size}|${file.lastModified}`;

// picks: productKey -> categoryId, for sub-category names found in two categories.
type Draft = { storeId: string; fileName: string; rows: Row[]; picks: Record<string, string>; stores: string[] };
const read = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? '') as T; } catch { return fallback; }
};
const keep = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
};

export function BulkUpload() {
  const [options, setOptions] = useState<Options | null>(null);
  const [storeId, setStoreId] = useState('');
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [fileStores, setFileStores] = useState<string[]>([]);
  const [photos, setPhotos] = useState<{ files: Map<string, File>; repeated: Set<string> }>({ files: new Map(), repeated: new Set() });
  const [existing, setExisting] = useState<Map<string, ExistingProduct> | null>(null);
  const [uploaded, setUploaded] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState<Map<number, string>>(new Map());
  const [running, setRunning] = useState(false);
  const [sending, setSending] = useState<Set<string>>(new Set());
  const [reading, setReading] = useState(false);
  const [finished, setFinished] = useState(0);
  const [total, setTotal] = useState(0);
  const [took, setTook] = useState<number | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [error, setError] = useState('');
  const stop = useRef(false);
  const restored = useRef(false);

  useEffect(() => {
    api<Options>('/api/options').then(setOptions).catch((e) => setError(e.message));
    // Deferred: restoring the last upload is a set of state updates.
    Promise.resolve().then(() => {
      const draft = read<Draft | null>(DRAFT, null);
      // A draft from the older CSV shape (price, category) cannot be shown.
      if (draft?.rows?.length && typeof draft.rows[0].mrp === 'string' && typeof draft.rows[0].photos === 'string') {
        setStoreId(draft.storeId); setFileName(draft.fileName); setRows(draft.rows);
        setPicks(draft.picks ?? {}); setFileStores(draft.stores ?? []);
      }
      restored.current = true;
    });
  }, []);

  useEffect(() => {
    if (!restored.current) return;
    const t = setTimeout(() => {
      if (!keep(DRAFT, { storeId, fileName, rows, picks, stores: fileStores } satisfies Draft)) setError('This browser cannot keep the file, so keep this tab open until the upload ends.');
    }, 400);
    return () => clearTimeout(t);
  }, [storeId, fileName, rows, picks, fileStores]);

  const loadExisting = useCallback(async (store: string) => {
    const { products } = await send<{ products: ExistingProduct[] }>('/api/bulk/check', { storeId: store });
    const map = new Map<string, ExistingProduct>();
    // Two of one name: the editor's own wins, so a re-upload reads as done.
    for (const p of products) if (!map.has(p.key) || p.mine) map.set(p.key, p);
    setExisting(map);
  }, []);

  useEffect(() => {
    if (!storeId) return;
    Promise.resolve().then(() => loadExisting(storeId)).catch((e) => setError(e.message));
  }, [storeId, loadExisting]);

  useEffect(() => {
    if (!running) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [running]);

  const checked = useMemo(() => {
    if (!options || !existing || !rows.length) return null;
    return checkRows(rows, {
      categories: options.categories, subCategories: options.subCategories,
      photos: new Set(photos.files.keys()), repeatedPhotos: photos.repeated, existing, picks,
    });
  }, [options, existing, rows, photos, picks]);

  const statusOf = useCallback((i: number) => {
    if (uploaded.has(productKey(rows[i].name))) return { label: 'Uploaded', tone: 'text-fg', note: '', bad: false };
    if (sending.has(productKey(rows[i].name))) return { label: 'Uploading…', tone: 'text-warn', note: '', bad: false };
    const reason = failed.get(i);
    if (reason) return { label: 'Failed', tone: 'text-danger', note: reason, bad: true };
    const state = checked?.states[i];
    if (!state) return { label: '…', tone: 'text-muted', note: '', bad: false };
    if (state.status === 'done') return { label: 'Already uploaded', tone: 'text-muted', note: '', bad: false };
    if (state.status === 'ready') return { label: 'Ready', tone: 'text-fg', note: '', bad: false };
    return { label: state.status === 'held' ? 'Held' : 'Error', tone: state.status === 'held' ? 'text-warn' : 'text-danger', note: state.errors.join(' '), bad: true };
  }, [rows, uploaded, sending, failed, checked]);

  const waiting = useMemo(() => (checked?.products ?? []).filter((p) => !uploaded.has(p.key)), [checked, uploaded]);
  const shown = useMemo(() => rows.map((_, i) => i).filter((i) => !errorsOnly || statusOf(i).bad), [rows, errorsOnly, statusOf]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const current = Math.min(page, pages - 1);
  const problems = useMemo(() => rows.reduce((n, _, i) => n + (statusOf(i).bad ? 1 : 0), 0), [rows, statusOf]);
  const done = checked?.states.filter((s) => s.status === 'done').length ?? 0;
  // The photos the list names, and which of those are still to be added.
  const needed = useMemo(() => [...new Set(rows.flatMap((row) => photoNames(row.photos).map(fileKey)))], [rows]);
  const missing = needed.filter((key) => !photos.files.has(key));
  const found = needed.length - missing.length;
  const unused = [...photos.files].filter(([key]) => !needed.includes(key)).map(([, file]) => file.name);
  const percent = total ? Math.round((finished / total) * 100) : 0;

  function reset() {
    setUploaded(new Set()); setSending(new Set()); setFailed(new Map()); setTook(null); setFinished(0); setTotal(0); setError(''); setPage(0);
  }

  // A chosen file and pasted JSON load the same way.
  function load(name: string, text: string) {
    const next = readFile(name, text);
    reset(); setRows(next.rows); setFileName(name); setPicks({}); setFileStores(next.stores);
    // What the store has may have changed since it was chosen, by this upload too.
    if (storeId) { setExisting(null); void loadExisting(storeId).catch((e) => setError(e.message)); }
    // Keep photo links only for this batch, or 6,000 products fill the browser's storage.
    const wanted = new Set(next.rows.flatMap((row) => photoNames(row.photos).map(fileKey)));
    const sent = read<Record<string, string>>(SENT, {});
    keep(SENT, Object.fromEntries(Object.entries(sent).filter(([id]) => wanted.has(fileKey(id.split('|')[0])))));
  }

  async function take(files: File[]) {
    if (running || !files.length) return;
    setError('');
    const lists = files.filter((f) => /\.(csv|json)$/i.test(f.name));
    const images = files.filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic)$/i.test(f.name));
    if (lists.length > 1) setError('Choose one CSV or JSON file at a time.');
    else if (lists.length === 1) {
      try {
        load(lists[0].name, decodeUtf8(await lists[0].arrayBuffer()));
      } catch (e) { setError((e as Error).message); }
    }
    if (images.length) {
      // Choosing again adds to what is there; the same file twice is not a clash.
      setPhotos((before) => {
        const map = new Map(before.files);
        const repeated = new Set(before.repeated);
        for (const file of images) {
          const key = fileKey(file.name);
          const other = map.get(key);
          if (other && photoId(other) !== photoId(file)) repeated.add(key);
          map.set(key, file);
        }
        return { files: map, repeated };
      });
      setFailed(new Map());
    }
  }

  async function upload() {
    const list: BulkProduct[] = waiting;
    if (!list.length || running) return;
    stop.current = false;
    setRunning(true); setSignedOut(false); setFailed(new Map()); setError(''); setTook(null); setFinished(0); setTotal(list.length);
    const started = Date.now();
    const known = read<Record<string, string>>(SENT, {});
    const byId = new Map([...photos.files.values()].map((file) => [photoId(file), file]));
    const photo = photoCache(known, async (id) => {
      const file = byId.get(id)!;
      const blob = await shrinkPhoto(file);
      const { url } = await withRetry(() => {
        const form = new FormData();
        form.append('file', new File([blob], file.name, { type: blob.type || file.type }));
        return send<{ url: string }>('/api/upload/card', form);
      });
      keep(SENT, { ...known, [id]: url });
      return url;
    });
    await runQueue(list, async (p) => {
      setSending((set) => new Set(set).add(p.key));
      const photoUrls: string[] = [];
      for (const name of p.photos) photoUrls.push(await photo(photoId(photos.files.get(name)!)));
      await withRetry(() => send('/api/bulk/products', {
        storeId, name: p.name, nameKn: p.nameKn, categoryId: p.categoryId, subCategoryId: p.subCategoryId, photoUrls, packs: p.packs,
        localName: p.localName, description: p.description, ingredients: p.ingredients, isVeg: p.isVeg,
      }));
      setUploaded((set) => new Set(set).add(p.key));
      setFinished((n) => n + 1);
    }, {
      stopped: () => stop.current,
      onFailed: (p, reason) => {
        setSending((set) => { const next = new Set(set); next.delete(p.key); return next; });
        setFailed((map) => { const next = new Map(map); for (const i of p.rows) next.set(i, reason); return next; });
        setFinished((n) => n + 1);
      },
      onSignedOut: () => setSignedOut(true),
    });
    setSending(new Set());
    setTook(Math.round((Date.now() - started) / 1000));
    setRunning(false);
  }

  function edit(i: number, column: Column, value: string) {
    if (value === rows[i][column]) return;
    setRows((list) => list.map((row, n) => (n === i ? { ...row, [column]: value.trim() } : row)));
    setFailed((map) => { const next = new Map(map); next.delete(i); return next; });
  }

  function startOver() {
    reset(); setRows([]); setFileName(''); setPicks({}); setFileStores([]); setPhotos({ files: new Map(), repeated: new Set() });
  }

  function pick(i: number, categoryId: string, everyOne: boolean) {
    const sub = rows[i].sub_category.toLowerCase();
    const keys = everyOne ? rows.filter((r) => r.sub_category.toLowerCase() === sub).map((r) => productKey(r.name)) : [productKey(rows[i].name)];
    setPicks((before) => ({ ...before, ...Object.fromEntries(keys.map((key) => [key, categoryId])) }));
    setFailed(new Map());
  }

  const categoryList = () => toCsv([['category', 'sub_category'], ...(options?.categories ?? []).flatMap((c) =>
    (options?.subCategories ?? []).filter((s) => s.category_id === c.id).map((s) => [c.name, s.name]))]);
  const firstLine = /\.json$/i.test(fileName) ? 1 : 2;
  const storeName = options?.stores.find((s) => s.id === storeId)?.name.trim().toLowerCase();
  const otherStores = storeName ? fileStores.filter((name) => name.toLowerCase() !== storeName) : [];

  return (
    <div className="mx-auto min-h-dvh max-w-7xl px-4 py-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Bulk upload</h1>
          <p className="text-xs text-muted">Products wait for admin approval. Rows with the same name are sizes of one product.</p>
        </div>
        <Link href="/" className="flex h-10 items-center rounded-lg border border-line px-3 text-sm">Back</Link>
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <select value={storeId} disabled={running} aria-label="Store" className="h-10 min-w-56 rounded-lg border border-line bg-surface px-3"
          onChange={(e) => { reset(); setExisting(null); setStoreId(e.target.value); }}>
          <option value="">Choose a store…</option>
          {options?.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <AddJson disabled={running} example={jsonTemplate()} onProceed={(text) => load('pasted.json', text)} />
        <button className={button} onClick={() => download('template.csv', toCsv([[...COLUMNS]]))}>CSV template</button>
        <button className={button} onClick={() => download('template.json', jsonTemplate())}>JSON template</button>
        <button className={button} disabled={!options} onClick={() => download('categories.csv', categoryList())}>Download categories</button>
        {rows.length > 0 && <button className={button} disabled={running} onClick={startOver}>Start over</button>}
      </div>

      <div className="mt-3 rounded-lg border border-dashed border-line bg-surface p-4 text-sm"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          setReading(true);
          void droppedFiles(e.dataTransfer).then(take).catch(() => setError('That folder could not be read. Choose it with “Photo folder” instead.')).finally(() => setReading(false));
        }}>
        <p className="font-medium">Drag your list and photo folder here, or use the buttons.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <FilePick title="Product list" hint="CSV or JSON file" chosen={fileName ? `${fileName} · ${rows.length} rows` : ''}
            accept=".csv,text/csv,.json,application/json" disabled={running} onFiles={take} />
          <FilePick title="Photo folder" hint="Every photo inside it" folder chosen={photos.files.size ? `${photos.files.size} photos added` : ''}
            disabled={running} onFiles={(files) => take(files.filter((f) => !/\.(csv|json)$/i.test(f.name)))} />
          <FilePick title="Single photos" hint="Pick one or more" accept="image/*" multiple chosen="" disabled={running} onFiles={take} />
        </div>
        {reading && <p role="status" className="mt-2 text-xs text-muted">Reading the folder…</p>}
      </div>

      <ol className="mt-3 grid gap-2 sm:grid-cols-4">
        {[
          { title: 'Choose a store', ok: !!storeId, note: storeId ? 'Chosen' : 'Use the list above' },
          { title: 'Add the list', ok: rows.length > 0, note: rows.length ? `${rows.length} rows` : 'Add JSON, or choose a file' },
          { title: 'Add the photos', ok: needed.length > 0 && !missing.length, note: needed.length ? `${found} of ${needed.length} found` : 'Photo folder or photos' },
          { title: 'Upload', ok: uploaded.size > 0 && !waiting.length, note: uploaded.size ? `${uploaded.size} sent for approval` : waiting.length ? 'Press Upload below' : 'After steps 1 to 3' },
        ].map((step, n) => (
          <li key={step.title} className={`rounded-lg border px-3 py-2 ${step.ok ? 'border-fg' : 'border-line'}`}>
            <p className="text-sm font-medium">{step.ok ? '✓' : `${n + 1}.`} {step.title}</p>
            <p className="tabular text-xs text-muted">{step.note}</p>
          </li>
        ))}
      </ol>
      {needed.length > 0 && missing.length > 0 && (
        <div className="mt-3">
          <progress aria-label="Photos found" className="h-2 w-full" value={found} max={needed.length} />
          <p role="status" className="text-sm font-medium text-warn">
            {photos.files.size ? `Still missing: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ` and ${missing.length - 5} more` : ''}` : 'Now add the photos'}
          </p>
          {unused.length > 0 && (
            <p className="text-xs text-muted">Added but not named in your list: {unused.slice(0, 5).join(', ')}{unused.length > 5 ? ` and ${unused.length - 5} more` : ''}</p>
          )}
        </div>
      )}
      {otherStores.length > 0 && (
        <div className="mt-3 rounded-lg border border-warn/40 px-4 py-3 text-sm text-warn">
          <p>The file names {otherStores.join(', ')}. These products go to the store chosen above.</p>
        </div>
      )}
      {error && <p role="alert" className="mt-3 rounded-lg border border-danger/40 px-4 py-3 text-sm text-danger">{error}</p>}
      {signedOut && (
        <p role="alert" className="mt-3 rounded-lg border border-warn/40 px-4 py-3 text-sm text-warn">
          Your sign-in expired and the upload paused. <a href="/login" target="_blank" rel="noreferrer" className="underline">Sign in again</a>, then press Upload.
        </p>
      )}
      {rows.length > 0 && !storeId && <p className="mt-3 text-sm text-warn">Choose a store to check the rows.</p>}

      {checked && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {running
              ? <button className={primary} onClick={() => { stop.current = true; }}>Pause</button>
              : <button className={primary} disabled={!waiting.length} onClick={upload}>Upload {waiting.length} product{waiting.length === 1 ? '' : 's'}</button>}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={errorsOnly} onChange={(e) => { setErrorsOnly(e.target.checked); setPage(0); }} />Errors only</label>
            <button className={button} disabled={running || !problems} onClick={() => download('failed-rows.csv', failureReport(rows, checked.states, failed, firstLine))}>Download report</button>
            <p className="tabular text-sm text-muted">{uploaded.size} uploaded · {done} rows already there · {problems} rows with problems</p>
          </div>
          {total > 0 && (
            <div className="mt-3 rounded-lg border border-line bg-surface p-3">
              <progress aria-label="Upload progress" className="h-3 w-full" value={finished} max={total} />
              <p className="tabular mt-1 text-sm" role="status">
                {running ? 'Uploading… ' : ''}{finished} of {total} products · {percent}%{took !== null && !running ? ` · took ${Math.floor(took / 60)}m ${took % 60}s` : ''}
              </p>
              {running && <p className="text-xs text-muted">Keep this tab open until it reaches 100%.</p>}
              {!running && took !== null && (
                <div className="mt-2 text-sm">
                  <p className="font-medium">{uploaded.size} sent for approval{failed.size ? ` · some failed: see the rows marked Failed, then press Upload again` : ''}</p>
                  {uploaded.size > 0 && <p className="text-muted">Customers cannot see them yet. Approve them in Admin → Approvals.</p>}
                </div>
              )}
            </div>
          )}

          <div className="mt-3 overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="text-xs text-muted">
                <tr><th className="p-2">Line</th><th className="p-2">Photo</th><th className="p-2">Status</th>{COLUMNS.map((c) => <th key={c} className="p-2">{c}</th>)}</tr>
              </thead>
              <tbody>
                {shown.slice(current * PAGE, (current + 1) * PAGE).map((i) => {
                  const status = statusOf(i);
                  return (
                    <tr key={i} className="border-t border-line align-top">
                      <td className="tabular p-2 text-muted">{i + firstLine}</td>
                      <td className="p-2">
                        <div className="flex w-24 flex-wrap gap-1">
                          {(photoNames(rows[i].photos).length ? photoNames(rows[i].photos).slice(0, 5) : ['']).map((name, n) => <Thumb key={`${n}:${name}`} file={photos.files.get(fileKey(name))} />)}
                        </div>
                      </td>
                      <td className="w-48 p-2">
                        <p className={`font-medium ${status.tone}`}>{status.label}</p>
                        <p className="text-xs text-muted">{status.note}</p>
                        {(['local_name', 'description', 'ingredients', 'veg'] as const).some((c) => rows[i][c]) && (
                          <p className="text-xs text-muted">Also: {(['local_name', 'description', 'ingredients', 'veg'] as const).filter((c) => rows[i][c]).map((c) => c.replace('_', ' ')).join(', ')}</p>
                        )}
                        {!rows[i].stock && <p className="text-xs font-medium text-warn">Stock {DEFAULT_STOCK} (default)</p>}
                        {checked.states[i]?.choices && status.label !== 'Uploaded' && (
                          <div className="mt-1 grid gap-1">
                            <select aria-label={`category, line ${i + firstLine}`} disabled={running} value={picks[productKey(rows[i].name)] ?? ''}
                              onChange={(e) => pick(i, e.target.value, false)} className="h-9 rounded border border-line bg-surface px-2 text-xs">
                              <option value="">Pick category…</option>
                              {checked.states[i].choices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                            {picks[productKey(rows[i].name)] && (
                              <button type="button" disabled={running} onClick={() => pick(i, picks[productKey(rows[i].name)], true)} className="text-left text-xs underline">Use for all “{rows[i].sub_category}”</button>
                            )}
                          </div>
                        )}
                      </td>
                      {COLUMNS.map((c) => (
                        <td key={c} className="p-1">
                          <input key={rows[i][c]} defaultValue={rows[i][c]} aria-label={`${c}, line ${i + firstLine}`} disabled={running || status.label === 'Uploaded'}
                            onBlur={(e) => edit(i, c, e.target.value)}
                            className={`h-9 rounded border border-line bg-surface px-2 ${c === 'name' || c === 'name_kn' ? 'w-40' : c === 'sub_category' || c === 'photos' ? 'w-32' : 'w-16'}`} />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pages > 1 && (
            <div className="mt-3 flex items-center gap-3 text-sm">
              <button className={button} disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
              <span className="tabular text-muted">Page {current + 1} of {pages}</span>
              <button className={button} disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function FilePick({ title, hint, chosen, accept, multiple, folder, disabled, onFiles }: {
  title: string; hint: string; chosen: string; accept?: string; multiple?: boolean; folder?: boolean; disabled: boolean; onFiles: (files: File[]) => void;
}) {
  return (
    <label className={`flex cursor-pointer flex-col rounded-lg border p-3 focus-within:border-fg hover:border-line-strong ${chosen ? 'border-fg' : 'border-line'} ${disabled ? 'pointer-events-none opacity-30' : ''}`}>
      <span className="text-sm font-semibold">{title}</span>
      <span className="text-xs text-muted">{hint}</span>
      <span className={`mt-2 min-h-4 truncate text-xs ${chosen ? 'text-fg' : 'text-muted'}`}>{chosen ? `✓ ${chosen}` : 'Nothing chosen'}</span>
      <span className="mt-2 flex h-9 items-center justify-center rounded-lg bg-raised text-sm font-medium">{chosen ? 'Change or add' : 'Choose'}</span>
      <input type="file" className="sr-only" accept={accept} multiple={multiple} disabled={disabled}
        ref={(input) => { if (folder) input?.setAttribute('webkitdirectory', ''); }}
        onChange={(e) => { onFiles([...(e.target.files ?? [])]); e.target.value = ''; }} />
    </label>
  );
}

function Thumb({ file }: { file: File | undefined }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!file || !ref.current) return;
    const url = URL.createObjectURL(file);
    ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  if (!file) return <span className="block size-10 rounded bg-raised" />;
  // eslint-disable-next-line @next/next/no-img-element -- a local file, not a served image
  return <img ref={ref} alt="" className="size-10 rounded bg-white object-contain" />;
}
