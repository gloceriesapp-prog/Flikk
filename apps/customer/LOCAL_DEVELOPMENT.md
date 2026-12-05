# Customer app local development

The active iPhone development checkout is `Flikk-local/apps/customer`.
Metro runs on port 8081. The API address is configured independently of Metro.

For local UI work against the approved hosted backend, create the ignored
`.env.development.local` file in that Customer directory:

```dotenv
EXPO_PUBLIC_API_URL=https://api.gloceries.com
EXPO_PUBLIC_API_FOLLOW_METRO_HOST=false
```

These are public connection settings, not credentials. Expo loads this file
on each start, so restarting Metro does not lose the selected backend.

```sh
npx expo start --dev-client --lan --port 8081
```

After changing the API URL, restart Metro with `--clear` and reopen the app so
its JavaScript bundle contains the new address.

`localhost` on an iPhone or Android phone means the phone itself. If deliberately
running Express on the Mac instead, configure its LAN URL, or use the existing
`EXPO_PUBLIC_API_FOLLOW_METRO_HOST=true` option with a local API URL. Do not leave
a phone pointed at `http://localhost:4000` when there is no API running there.

An availability request with `NETWORK_ERROR` / status 0 has not received an HTTP
response. Check the API connection before investigating stock or shop hours.
The bill can remain visible while unavailable, but checkout still requires a
successful availability check and a fresh server-confirmed quote.

## Verified connection repair (3 December 2026)

A restarted Metro process had no local environment file and inlined the development
fallback `http://localhost:4000`. The iPhone reported `NETWORK_ERROR`, status 0,
for availability; the public backend itself was healthy. The active development
checkout now has the ignored public API file above, Metro was restarted with a
cleared bundle cache, and the iPhone app was reopened. Temporary accessibility
and console diagnostics were removed after identifying the cause. No backend
credentials or production resources were changed.
