import assert from "node:assert/strict";
import test from "node:test";
import { detectDevice, isValidUpiLink, paymentMethodFor, razorpayDisplay, upiLaunchUrl, upiMethods } from "./paymentMethods.ts";

const link = "upi://pay?pa=gloceries@razorpay&pn=Gloceries&tr=pay_ABC123&am=249.50&cu=INR";

test("UPI flow follows device and backend support", () => {
  const live = { online: true, cod: true, upi_intent: true };
  assert.deepEqual(upiMethods("desktop", live), ["upi_qr"]);
  assert.deepEqual(upiMethods("ios", live), ["upi"]);
  assert.deepEqual(upiMethods("android", live), ["upi_any"]); // nothing known: system UPI list only
  assert.deepEqual(upiMethods("android", live, ["phonepe", "gpay", "nope"]), ["upi_app:gpay", "upi_app:phonepe", "upi_any"]);
  assert.deepEqual(upiMethods("android", { ...live, upi_intent: false }), ["upi"]);
  assert.deepEqual(upiMethods("android", { ...live, online: false }), []);
  assert.equal(detectDevice("Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile"), "android");
  assert.equal(detectDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)"), "ios");
  assert.equal(detectDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"), "desktop");
});

test("UPI link must match the exact amount and be a plain upi://pay", () => {
  assert.equal(isValidUpiLink(link, 24950), true);
  assert.equal(isValidUpiLink(link, 24900), false); // amount mismatch
  assert.equal(isValidUpiLink(link.replace("cu=INR", "cu=USD"), 24950), false);
  assert.equal(isValidUpiLink(link + "&am=1", 24950), false); // two amounts
  assert.equal(isValidUpiLink("https://evil.example/pay?am=249.50", 24950), false);
  assert.equal(isValidUpiLink(link.replace("tr=pay_ABC123&", ""), 24950), false);
});

test("Android app launch keeps the same upi request", () => {
  assert.equal(upiLaunchUrl(link, "upi_any"), link);
  assert.equal(
    upiLaunchUrl(link, "upi_app:phonepe"),
    "intent://pay?pa=gloceries@razorpay&pn=Gloceries&tr=pay_ABC123&am=249.50&cu=INR#Intent;scheme=upi;package=com.phonepe.app;end",
  );
});

test("only COD is a cash order; Razorpay shows only the chosen method", () => {
  assert.equal(paymentMethodFor("cod"), "cod");
  assert.equal(paymentMethodFor("upi_qr"), "online");
  assert.equal(razorpayDisplay("cod"), undefined);
  assert.deepEqual((razorpayDisplay("card") as { display: { sequence: string[] } }).display.sequence, ["block.chosen"]);
});
