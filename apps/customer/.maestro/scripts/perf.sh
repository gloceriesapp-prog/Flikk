#!/usr/bin/env bash
# Frame timing + memory around a Maestro flow (default: home scroll).
# Usage: scripts/perf.sh [flow] [package]   e.g. scripts/perf.sh flows/03-home-scroll.yaml
set -euo pipefail
FLOW="${1:-flows/03-home-scroll.yaml}"
PKG="${2:-com.gloceries.customer}"
OUT="qa/perf-$(date +%Y%m%d-%H%M%S)"; mkdir -p "$OUT"
adb devices | grep -q "device$" || { echo "No Android device connected"; exit 1; }
echo "Device: $(adb shell getprop ro.product.model) / Android $(adb shell getprop ro.build.version.release)" | tee "$OUT/device.txt"
adb shell dumpsys package "$PKG" | grep -m1 versionName | tee -a "$OUT/device.txt"
for i in 1 2 3; do
  adb shell am force-stop "$PKG"
  adb shell am start -W -n "$PKG/.MainActivity" | grep -E "TotalTime|WaitTime" | sed "s/^/cold start run $i: /" | tee -a "$OUT/cold-start.txt"
  sleep 3
done
adb shell dumpsys meminfo "$PKG" | grep -E "TOTAL PSS|TOTAL:" | head -1 | sed 's/^/memory before: /' | tee "$OUT/memory.txt"
adb shell dumpsys gfxinfo "$PKG" reset >/dev/null
maestro test "$FLOW" "${@:3}"
adb shell dumpsys gfxinfo "$PKG" > "$OUT/gfxinfo.txt"
adb shell dumpsys meminfo "$PKG" | grep -E "TOTAL PSS|TOTAL:" | head -1 | sed 's/^/memory after: /' | tee -a "$OUT/memory.txt"
grep -E "Total frames rendered|Janky frames|50th percentile|90th percentile|95th percentile|99th percentile|Slow UI thread|Slow bitmap uploads|Slow issue draw commands" "$OUT/gfxinfo.txt" | tee "$OUT/summary.txt"
echo "Targets: janky < 5%, 90th percentile < 16ms (60Hz). Saved to $OUT"
