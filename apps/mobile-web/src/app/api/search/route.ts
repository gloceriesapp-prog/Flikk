import { NextResponse, type NextRequest } from "next/server";
import { currentPin, searchProducts } from "@/lib/api";

// Proxy for live search: the browser can't call the API cross-origin, and the
// pin cookie scopes results to stores that deliver to the customer.
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim().slice(0, 80) ?? "";
  if (q.length < 2) return NextResponse.json({ products: [] });
  const pin = await currentPin();
  if (!pin) return NextResponse.json({ error: "NO_LOCATION" }, { status: 400 });
  try {
    return NextResponse.json({ products: await searchProducts(pin, q) });
  } catch {
    return NextResponse.json({ error: "UPSTREAM" }, { status: 502 });
  }
}
