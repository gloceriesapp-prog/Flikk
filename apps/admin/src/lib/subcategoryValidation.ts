// Sub-category write-path validation + row mapping — used by
// app/api/subcategories/route.ts (POST) and .../[id]/route.ts (PATCH),
// same "one place, not two copies" pattern as lib/categoryValidation.ts.

export interface SubCategoryWriteInput {
  categoryId: string;
  name: string;
  imageUrl?: string | null;
  sortOrder?: number;
}

export function validateSubCategoryInput(input: Partial<SubCategoryWriteInput>): asserts input is SubCategoryWriteInput {
  if (typeof input.categoryId !== 'string' || !input.categoryId.trim()) throw new Error('categoryId is required.');
  if (typeof input.name !== 'string' || !input.name.trim()) throw new Error('Sub-category name is required.');
  if (input.name.trim().toLowerCase()==='general') throw new Error('General is no longer used. Choose the category directly or a named filter group.');
  validateImageUrl(input.imageUrl);
  if (input.sortOrder !== undefined && (!Number.isInteger(input.sortOrder) || input.sortOrder < 0)) throw new Error('Sort order must be a non-negative integer.');
}

export interface SubCategoryRow {
  category_id: string;
  name: string;
  image_url: string | null;
  sort_order: number;
}

export function toSubCategoryRow(input: SubCategoryWriteInput): SubCategoryRow {
  return {
    category_id: input.categoryId,
    name: input.name.trim(),
    image_url: input.imageUrl?.trim() || null,
    sort_order: input.sortOrder ?? 0,
  };
}

function validateImageUrl(value: unknown) {
  if (value === undefined || value === null || value === '') return;
  if (typeof value !== 'string') throw new Error('Image must be an HTTP or HTTPS URL.');
  try {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
  } catch {
    throw new Error('Image must be an HTTP or HTTPS URL.');
  }
}

// Omitted imageUrl preserves the saved image; an explicit null clears it.
export function toSubCategoryPatch(input: unknown): { name?: string; image_url?: string | null } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid sub-category changes.');
  const body = input as Record<string, unknown>;
  const patch: { name?: string; image_url?: string | null } = {};
  if ('name' in body) {
    if (typeof body.name !== 'string' || !body.name.trim()) throw new Error('Sub-category name is required.');
    if(body.name.trim().toLowerCase()==='general') throw new Error('General is no longer used.');
    patch.name = body.name.trim();
  }
  if ('imageUrl' in body) {
    validateImageUrl(body.imageUrl);
    patch.image_url = typeof body.imageUrl === 'string' ? body.imageUrl.trim() || null : null;
  }
  if (!Object.keys(patch).length) throw new Error('No sub-category changes provided.');
  return patch;
}
