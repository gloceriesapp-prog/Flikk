# Gloceries iPhone demo

A separate standalone app, **Gloceries Demo**, with identifier
`com.gloceries.customer.demo` and URL scheme `gloceries-demo`.
It bundles its JavaScript, uses the `demo` update channel, and uses an iOS
runtime suffixed `-demo-1`. Production app identity and channels are unchanged.
No Metro server, laptop or App Store release is required to run the installed
app. Internet is required for login, catalogue and other API-backed features.

## Backend

This internal demo uses the existing live HTTPS API at
`https://api.gloceries.com`, as explicitly requested. It uses real catalogue,
accounts, orders and payments. Internal app distribution does not turn those
operations into test operations. No separate backend or database is provisioned.

The `demo` build profile pins that public endpoint, uses EAS `production`
environment settings for the SDK/build configuration, and keeps its app identity,
runtime and update channel separate. Localhost/LAN URLs remain blocked.
The production app and its production update channel are not published or changed.

Register the new iOS bundle identifier for the Google Maps SDK if the existing
SDK configuration is restricted to the production identifier. Keep signing and
provider credentials in their approved stores, never in this repo.

## Build and install

From `apps/customer`, using the committed source containing all desired changes:

1. Register the connected iPhone with `eas device:create`.
2. Run the public preflight with the configured demo endpoint:
   `CUSTOMER_APP_VARIANT=demo EXPO_PUBLIC_API_URL=https://api.gloceries.com npm run verify:demo`.
3. Run `npm run build:demo:ios`. This uses EAS cloud builders; no local Xcode
   archive or App Store submission is required. EAS handles demo signing with
   the authorized Apple account and the registered device's provisioning profile.
4. Install the finished internal-build link on the registered iPhone. Enable
   Developer Mode if iOS requires it.
5. Record the build ID and exact source commit, then verify login, location,
   bento artwork, variants, and cart. Place an order only when a real purchase is intended. Quit the app, stop Metro,
   disconnect from the Mac, and relaunch on mobile data to confirm independence.

The current source must be committed before upload. Cloud build service fees depend on the Expo account plan.

## Subsequent UI updates

Set `DEMO_NATIVE_BUILD_COMMIT` to the exact source commit of the installed demo
build and run `npm run update:demo:ios -- "Describe the demo changes"`.
This checks committed native inputs and publishes only to `demo`, using EAS
`production` environment values with local dotenv loading disabled. It cannot
publish changes to the production channel. If the native inventory changed,
create another demo build instead. The app downloads updates in the background;
use its existing restart prompt or a subsequent cold launch to apply one.

The `config/` folder is part of the native-input inventory because it controls
app identity, deep links and the bundle/runtime configuration.

## Verified installed baseline

`installed-build.json` records the verified internal iPhone build, its exact
source commit, runtime and artifact checksum. The app was installed and launched
on the registered iPhone on 30 November 2026. Use that source commit for
`DEMO_NATIVE_BUILD_COMMIT` until a newer native demo build is installed.
