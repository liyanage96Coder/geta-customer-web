/** "Large", "500 g", or "Regular": the label a variant shows. Kept apart so cards don't pull in the item sheet. */
export const variantName = (v: { label: string | null; packSize: string | null; packUnit: string | null }) =>
  v.label ?? (v.packSize ? `${Number(v.packSize)} ${v.packUnit ?? ''}`.trim() : 'Regular');
