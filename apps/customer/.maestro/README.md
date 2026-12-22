# Customer app — Maestro end-to-end tests

**Staging only.** These flows place real orders and payments on whatever backend the installed build points to.

## Setup
1. Install a **release staging build** of `com.gloceries.customer` on the phone (dev builds are too slow for perf numbers).
2. `adb devices` shows the phone. Install Maestro: `curl -Ls https://get.maestro.mobile.dev | bash`
3. On the **staging** backend, add your test number to `LOGIN_TEST_OTPS` (fixed OTP, no SMS).
4. Razorpay must be in **test mode** on staging (flows 07/08 click the test bank's Success/Failure page).

## Run
```bash
cd apps/customer
maestro test .maestro/flows/01-login.yaml -e TEST_PHONE=XXXXXXXXXX -e TEST_OTP=XXXXXX   # one flow
TEST_PHONE=XXXXXXXXXX TEST_OTP=XXXXXX .maestro/scripts/run-all.sh                    # all flows x3
.maestro/scripts/perf.sh                                                             # scroll perf
maestro studio                                                                       # inspect elements live
```

## Flows
| # | Flow | Checks |
|---|---|---|
| 01 | Login | OTP login, location, session survives restart |
| 02 | Login errors | short number blocked, wrong OTP message, back, guest mode |
| 03 | Home scroll | loads, 5× scroll, tabs, no "99% OFF" or ₹1 shown |
| 04 | Search | English, Kannada name, empty result |
| 05 | Cart | add, +/−, bill |
| 06 | Checkout COD | order placed |
| 07 | Online pay success | Razorpay test → order placed |
| 08 | Online pay failure | no order, retry shown, cart kept |
| 09 | Track order | tracking screen, summary |
| 10 | Cancel order | dialog, keep, cancel |
| 11 | Offline | banner, recovery |
| 12 | Background resume | cart kept after 60 s |

## Known gaps
- The app has few `testID`s, so flows use visible text. Text changes break flows. Add `testID`s to: phone input, Continue, ADD buttons, cart bar, Pay button, payment methods, order-placed screen, cancel buttons.
- Partner and rider steps (accept, pack, pickup, deliver) are manual for now; flow 09 only checks the customer side.
- Razorpay's test page text can change; check with `maestro studio` if 07/08 fail at that step.
