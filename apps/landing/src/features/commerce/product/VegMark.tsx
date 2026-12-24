export function VegMark({ veg }: { veg: boolean | null | undefined }) {
  if (veg == null) return null;
  return (
    <span
      className={`shop-veg ${veg ? '' : 'nonveg'}`}
      role="img"
      aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'}
    />
  );
}
