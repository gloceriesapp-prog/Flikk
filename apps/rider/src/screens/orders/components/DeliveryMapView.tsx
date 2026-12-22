// The trip screen's map: the rider's live position, the current destination
// (a store, then the customer) and the route between them — framed together,
// the way the customer app's tracking map shows a delivery. Turn-by-turn
// stays in Google Maps (openNavigation); this map answers "where am I going,
// and how far is it".
//
// Route: the shared saved road route for this leg (GET /rider/orders/:id/
// route — the same line the customer sees), drawn solid from the rider
// onward (roadAhead hides the part already ridden). It's asked for on the
// first GPS fix and re-checked every ROUTE_CHECK_MS for a re-route (no Google
// cost). Until it lands, or when routing is unavailable, a dashed straight
// connector stands in.
//
// Camera: fits rider + destination (+ route) inside `edgePadding`, so the
// whole route sits between the screen's top bar and bottom card. It re-fits
// when the leg or route changes or the rider has moved REFIT_METERS — not on
// every GPS tick. Once the rider drags the map it stops re-fitting until
// they tap "Re-centre".
//
// Needs a native dev build — react-native-maps isn't in plain Expo Go
// (app.config.js's own note).

import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import Constants from 'expo-constants';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, type EdgePadding } from 'react-native-maps';
import { House, LocateFixed, Store } from 'lucide-react-native';
import { colors, shadow } from '../../../theme/tokens';
import { GRAYSCALE_MAP_STYLE } from '../../../location/mapStyle';
import { watchRiderLocation, type Coordinates } from '../../../location/riderLocation';
import { fetchOrderRoute } from '../../../api/directions';
import { isLocalOrder } from '../../../store/useRiderOrdersStore';
import { distanceKm } from '../../../utils/geo';
import { roadAhead } from './roadAhead';

const DELTA = 0.02;
// Android always gets Google Maps; iOS only in a build with the iOS Google
// Maps key (app.config.js bakes hasIosGoogleMaps into extra), else Apple Maps
// muted — it ignores customMapStyle.
const HAS_IOS_GOOGLE_MAPS = Constants.expoConfig?.extra?.hasIosGoogleMaps === true;
const USES_GOOGLE_MAPS = Platform.OS === 'android' || HAS_IOS_GOOGLE_MAPS;
const MAP_STYLE = [...GRAYSCALE_MAP_STYLE, { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] }];

// How often the map checks the shared route for a re-route (no Google cost).
const ROUTE_CHECK_MS = 20_000;
const REFIT_METERS = 60;
const ROUTE_COLOR = colors.primary;
const PIN_COLOR = '#1F2A1F';

// Pin: icon circle, a short stem, and a dot that sits exactly on the
// location (the marker anchor) — same shape as the customer app's pins.
const PIN_CIRCLE = 34;
const PIN_STEM = 8;
const PIN_DOT = 10;
const PIN_HEIGHT = PIN_CIRCLE + PIN_STEM + PIN_DOT;
const PIN_ANCHOR_Y = (PIN_CIRCLE + PIN_STEM + PIN_DOT / 2) / PIN_HEIGHT;

interface Props {
  // The server keeps one shared route per order and leg (pickup for a store
  // destination, drop for the customer).
  orderId: string;
  destination: Coordinates;
  destinationKind?: 'store' | 'customer';
  // Space the screen's own UI covers on each side; the route is framed inside it.
  edgePadding: EdgePadding;
  // Fired on every real GPS fix (one watcher for the whole screen).
  onRiderMove?: (coords: Coordinates) => void;
}

// Straight stand-in until the road route lands: short dashes, sized the same
// on every map provider.
function dashes(from: Coordinates, to: Coordinates): Coordinates[][] {
  const n = 14;
  const at = (t: number) => ({
    latitude: from.latitude + (to.latitude - from.latitude) * t,
    longitude: from.longitude + (to.longitude - from.longitude) * t,
  });
  return Array.from({ length: n }, (_, i) => [at((i + 0.15) / n), at((i + 0.7) / n)]);
}

function DestinationPin({ coordinate, isStore }: { coordinate: Coordinates; isStore: boolean }) {
  const Icon = isStore ? Store : House;
  return (
    <Marker coordinate={coordinate} anchor={{ x: 0.5, y: PIN_ANCHOR_Y }} centerOffset={{ x: 0, y: -(PIN_HEIGHT / 2 - PIN_DOT / 2) }} zIndex={2}>
      <View collapsable={false} className="items-center" style={{ height: PIN_HEIGHT }}>
        <View
          className="items-center justify-center rounded-full border-2 border-white"
          style={{ width: PIN_CIRCLE, height: PIN_CIRCLE, backgroundColor: PIN_COLOR }}
        >
          <Icon size={17} color="#FFFFFF" strokeWidth={2.2} />
        </View>
        <View style={{ width: 2, height: PIN_STEM, backgroundColor: PIN_COLOR }} />
        <View className="rounded-full border-2 border-white" style={{ width: PIN_DOT, height: PIN_DOT, backgroundColor: PIN_COLOR }} />
      </View>
    </Marker>
  );
}

// Google-Maps-style "you are here": a blue dot with a white ring and a soft halo.
function RiderDot({ coordinate }: { coordinate: Coordinates }) {
  return (
    <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 0.5 }} zIndex={3}>
      <View collapsable={false} className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: 'rgba(21,93,252,0.18)' }}>
        <View className="h-[18px] w-[18px] rounded-full border-[3px] border-white" style={{ backgroundColor: ROUTE_COLOR }} />
      </View>
    </Marker>
  );
}

export function DeliveryMapView({ orderId, destination, destinationKind = 'customer', edgePadding, onRiderMove }: Props) {
  const mapRef = useRef<MapView>(null);
  const [riderCoords, setRiderCoords] = useState<Coordinates | null>(null);
  const [routeCoords, setRouteCoords] = useState<Coordinates[] | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [userMoved, setUserMoved] = useState(false);
  const routeVersion = useRef<number | null>(null);
  const lastFit = useRef<{ key: string; at: Coordinates } | null>(null);
  const hasFix = riderCoords !== null;
  const [permissionDenied, setPermissionDenied] = useState(false);
  const isStore = destinationKind === 'store';

  useEffect(() => {
    let subscription: { remove: () => void } | null = null;
    let cancelled = false;
    watchRiderLocation((coords) => {
      if (cancelled) return;
      setRiderCoords(coords);
      onRiderMove?.(coords);
    }).then((sub) => {
      if (cancelled) {
        sub?.remove();
        return;
      }
      if (!sub) setPermissionDenied(true);
      subscription = sub;
    });
    return () => {
      cancelled = true;
      subscription?.remove();
    };
    // onRiderMove intentionally excluded — a parent passing an inline fn
    // must not tear down and re-open the GPS watcher on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load the shared route once the first fix is in (the server uses the
  // rider's reported position to work it out), then check for re-routes.
  useEffect(() => {
    // Local demo orders have no server route — the dashed connector shows.
    if (!hasFix || isLocalOrder(orderId)) return;
    let cancelled = false;
    const load = () => fetchOrderRoute(orderId, isStore ? 'pickup' : 'drop')
      .then((route) => {
        if (cancelled || route.version === null || route.version === routeVersion.current) return;
        routeVersion.current = route.version;
        if (route.polyline.length >= 2) setRouteCoords(route.polyline);
      })
      .catch(() => {});
    void load();
    const timer = setInterval(() => { void load(); }, ROUTE_CHECK_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [hasFix, orderId, isStore]);

  const line = riderCoords && routeCoords ? roadAhead(routeCoords, riderCoords) : null;

  const fit = useCallback(() => {
    const map = mapRef.current;
    if (!map || !riderCoords) return;
    map.fitToCoordinates([riderCoords, destination, ...(line ?? [])], { edgePadding, animated: true });
    lastFit.current = { key: `${orderId}-${destinationKind}-${routeVersion.current}`, at: riderCoords };
  }, [riderCoords, destination, line, edgePadding, orderId, destinationKind]);

  // Re-fit on a new leg/route or a real move — not on every GPS tick.
  useEffect(() => {
    if (!mapReady || !riderCoords || userMoved) return;
    const key = `${orderId}-${destinationKind}-${routeVersion.current}`;
    const prev = lastFit.current;
    if (prev && prev.key === key && distanceKm(prev.at, riderCoords) * 1000 < REFIT_METERS) return;
    fit();
  }, [mapReady, riderCoords, userMoved, orderId, destinationKind, routeCoords, fit]);

  if (permissionDenied) {
    return (
      <View className="absolute inset-0 items-center justify-center gap-1 bg-mist px-6">
        <Text className="text-center text-[13px] font-semibold text-ink">Location permission needed</Text>
        <Text className="text-center text-[12px] text-ink/50">Enable location access to show your route on the map.</Text>
      </View>
    );
  }

  return (
    <View className="absolute inset-0 bg-mist">
      <MapView
        ref={mapRef}
        style={{ flex: 1 }}
        provider={USES_GOOGLE_MAPS ? PROVIDER_GOOGLE : undefined}
        customMapStyle={USES_GOOGLE_MAPS ? MAP_STYLE : undefined}
        mapType={USES_GOOGLE_MAPS ? 'standard' : 'mutedStandard'}
        initialRegion={{ ...destination, latitudeDelta: DELTA, longitudeDelta: DELTA }}
        onMapReady={() => setMapReady(true)}
        onPanDrag={() => setUserMoved(true)}
        showsCompass={false}
        showsPointsOfInterests={false}
        toolbarEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
      >
        {line ? (
          <>
            {/* White casing under the blue line, like Google Maps. */}
            <Polyline coordinates={line} strokeColor="#FFFFFF" strokeWidth={9} lineJoin="round" lineCap="round" />
            <Polyline coordinates={line} strokeColor={ROUTE_COLOR} strokeWidth={5} lineJoin="round" lineCap="round" />
          </>
        ) : riderCoords ? (
          dashes(riderCoords, destination).map((segment, i) => (
            <Polyline key={i} coordinates={segment} strokeColor={ROUTE_COLOR} strokeWidth={4} lineCap="round" />
          ))
        ) : null}

        <DestinationPin coordinate={destination} isStore={isStore} />
        {riderCoords ? <RiderDot coordinate={riderCoords} /> : null}
      </MapView>

      {userMoved && riderCoords ? (
        <Pressable
          onPress={() => {
            setUserMoved(false);
            fit();
          }}
          accessibilityLabel="Re-centre the map on the route"
          className="absolute right-4 h-11 flex-row items-center gap-1.5 rounded-full bg-white px-4"
          style={[{ bottom: (edgePadding.bottom ?? 0) - 24 }, shadow.chip]}
        >
          <LocateFixed size={17} color={colors.ink} strokeWidth={2} />
          <Text className="text-[14px] font-semibold text-ink">Re-centre</Text>
        </Pressable>
      ) : null}

      {!riderCoords ? (
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center bg-mist/80">
          <ActivityIndicator color={colors.ink} />
          <Text className="mt-2 text-[12px] font-medium text-ink/50">Getting your location…</Text>
        </View>
      ) : null}
    </View>
  );
}
