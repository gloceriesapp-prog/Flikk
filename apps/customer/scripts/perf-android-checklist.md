# Android Release Performance Checklist

Run this gate before major customer-app UI releases. Debug dev-client builds add ~15–20 ms of JS/Fabric overhead per frame, so always judge real fps on a **release APK**.

## 1. Build a release APK (test backend / non-production only when validating payments)
```bash
cd apps/customer/android
./gradlew assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
```

## 2. Devices to test
- **Primary physical device:** `CPH2381` (1080×2412, 120 Hz = 8.33 ms budget)
- **Low-end baseline (recommended AVD):** 1080×1920, 60 Hz (16.6 ms budget), 3 GB RAM

## 3. Capture clean metrics
1. Force-stop and launch fresh (`adb shell am force-stop <pkg>`).
2. Wait for Home (`All`) to finish loading.
3. Reset counters:
   ```bash
   adb shell dumpsys gfxinfo <pkg> reset
   ```
4. Execute the 5 scenarios:
   - **Slow drag scroll on `All`** (4 down, 3 up, 900 ms per swipe)
   - **Fast fling scroll on `All`** (5 down, 4 up, 120 ms per swipe)
   - **Cold quick-category taps** (`Grocery` → `Fresh` → `Icecream` → `Snacks`)
   - **Warm revisit taps** (`All` ↔ `Grocery` ↔ `Fresh`)
   - **Vertical tile switches** (`Meat & Seafood` → `Pooja & Flowers` → `Pre order` → `Glo Now`)
5. Inspect:
   ```bash
   adb shell dumpsys gfxinfo <pkg>
   adb shell dumpsys meminfo <pkg>
   ```

## 4. Target release thresholds
| Metric | 120 Hz device target | 60 Hz / 3 GB AVD target |
|---|---:|---:|
| Median frame (`p50`) | ≤ 8 ms | ≤ 14 ms |
| Tail frame (`p95`) | ≤ 16 ms | ≤ 24 ms |
| Slow bitmap uploads (per scenario) | ≤ 15 | ≤ 20 |
| Attached Android Views (`All`) | ≤ 950 | ≤ 950 |
| Total PSS | ≤ 650 MB | ≤ 550 MB |
| Fatal / JS errors / ANRs | `0` | `0` |
| Header split color / ETA leak across tiles | `0` | `0` |
