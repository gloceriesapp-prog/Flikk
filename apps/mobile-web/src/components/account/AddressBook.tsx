"use client";

import { useState } from "react";
import type { Address } from "@/lib/api";
import { account, type AccountError } from "@/lib/accountClient";
import type { Pin } from "@/lib/pin";
import { AddressForm } from "@/components/checkout/AddressForm";
import { Notice } from "@/components/layout/Notice";
import { PageHeader } from "@/components/layout/PageHeader";

// Saved addresses: add, edit, make default, delete (same /addresses API as
// the app). The default address is the one checkout picks first.
export function AddressBook({ initial, name, pin }: { initial: Address[] | null; name: string; pin: Pin | null }) {
  const [addresses, setAddresses] = useState(initial ?? []);
  const [editing, setEditing] = useState<Address | "new" | null>(initial?.length === 0 ? "new" : null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = async () => setAddresses(await account<Address[]>("addresses"));

  const act = async (id: string, call: () => Promise<unknown>) => {
    setBusy(id);
    setError(null);
    try {
      await call();
      await reload();
    } catch (e) {
      setError((e as AccountError).message);
    } finally {
      setBusy(null);
      setConfirmDelete(null);
    }
  };

  if (initial === null) {
    return (
      <main className="min-h-dvh bg-surface">
        <PageHeader title="Saved addresses" />
        <Notice icon="📶" title="Couldn't load your addresses" body="Check your connection and try again." />
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-surface pb-10">
      <PageHeader title="Saved addresses">
        {!editing && (
          <button type="button" onClick={() => setEditing("new")} className="px-3 text-[14px] font-bold text-action">
            + Add
          </button>
        )}
      </PageHeader>

      {error && <p role="alert" className="m-4 rounded-lg bg-danger/10 px-3 py-2 text-[13px] font-semibold text-danger">{error}</p>}

      {editing ? (
        <section className="m-4 rounded-2xl bg-white p-4">
          <h2 className="mb-3 text-[16px] font-extrabold">{editing === "new" ? "New address" : "Edit address"}</h2>
          <AddressForm
            key={editing === "new" ? "new" : editing.id}
            name={name}
            pin={pin}
            first={addresses.length === 0}
            initial={editing === "new" ? undefined : editing}
            onCancel={addresses.length ? () => setEditing(null) : undefined}
            onSaved={async () => {
              setEditing(null);
              await reload().catch(() => undefined);
            }}
          />
        </section>
      ) : addresses.length === 0 ? (
        <Notice icon="📍" title="No saved addresses" body="Add one to check out faster.">
          <button type="button" onClick={() => setEditing("new")} className="press mt-6 inline-flex h-11 items-center rounded-xl bg-action px-6 text-[14px] font-bold text-white">
            Add address
          </button>
        </Notice>
      ) : (
        <ul className="space-y-3 p-4">
          {addresses.map((address) => (
            <li key={address.id} className="rounded-2xl bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-bold">
                    {address.label} · {address.recipient_name}
                  </p>
                  <p className="mt-0.5 text-[13px] text-ink-3">{[address.line1, address.landmark].filter(Boolean).join(", ")}</p>
                </div>
                {address.is_default && <span className="shrink-0 rounded-full bg-success/10 px-2.5 py-1 text-[11.5px] font-bold text-success">Default</span>}
              </div>
              {confirmDelete === address.id ? (
                <div className="mt-3 flex items-center gap-2 text-[13.5px]">
                  <span className="flex-1 font-semibold">Delete this address?</span>
                  <button type="button" onClick={() => setConfirmDelete(null)} className="h-9 rounded-lg border border-line px-3 font-bold">No</button>
                  <button
                    type="button"
                    disabled={busy === address.id}
                    onClick={() => act(address.id, () => account(`addresses/${address.id}`, undefined, "DELETE"))}
                    className="h-9 rounded-lg bg-danger px-3 font-bold text-white disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              ) : (
                <div className="mt-3 flex gap-4 text-[13.5px] font-bold">
                  <button type="button" onClick={() => setEditing(address)} className="text-action">Edit</button>
                  {!address.is_default && (
                    <button
                      type="button"
                      disabled={busy === address.id}
                      onClick={() => act(address.id, () => account(`addresses/${address.id}/default`, {}, "PATCH"))}
                      className="text-action disabled:opacity-50"
                    >
                      Make default
                    </button>
                  )}
                  <button type="button" onClick={() => setConfirmDelete(address.id)} className="text-danger">Delete</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
