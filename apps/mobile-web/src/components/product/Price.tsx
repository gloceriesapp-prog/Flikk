import { formatRupees } from "@/lib/pricing";

export function Price({ price, mrp, size = "sm" }: { price: number; mrp: number; size?: "sm" | "md" }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className={`font-bold ${size === "md" ? "text-[15px]" : "text-[14px]"}`}>{formatRupees(price)}</span>
      {mrp > price && (
        <span className="text-[12px] text-ink-4 line-through">
          <span className="sr-only">MRP </span>
          {formatRupees(mrp)}
        </span>
      )}
    </span>
  );
}
