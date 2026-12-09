import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
// A coordinate-anchored pin follows live GPS. Panning switches to a fixed
// centre pin so the map can move underneath it for manual delivery selection.
//
// This used to be two screens (a plain search list, then a separate
// MapConfirmScreen navigated to after a search/GPS fix) — merged into one
// so map + confirm is always visible immediately, no dead middle page.
// route.params.latitude/longitude/addressLabel/city are an optional
// starting point (LocationPermissionScreen passes real GPS coords straight
// in); omitted, the map opens centered on the default launch zone
// (Kaup/outer Udupi, CLAUDE.md) and waits for a search or the on-map
// "Current location" pill.
//
// Needs a native map — react-native-maps is not bundled in plain Expo Go as
// of SDK 52+, this screen requires a development build (`npx expo run:ios` /
// EAS dev client) to actually render. See src/screens/location/README.md.

import { GpsSignal01Icon } from '@hugeicons/core-free-icons';
import { useQueryClient } from '@tanstack/react-query';
import { fetchAddresses, setDefaultAddress } from '../../api/addresses';
import { matchSavedAddress } from '../../features/delivery-address/matchSavedAddress';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import MapView, { PROVIDER_GOOGLE, type Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppIcon } from '../../components/AppIcon';
import { DismissKeyboardView } from '../../components/DismissKeyboardView';
import {
  distanceKm,
  formatDistance,
  geocodeAddress,
  requestLocationPermission,
  reverseGeocode,
  searchPlaces,
  type Coordinates,
} from '../../location/geocoding';
import { distanceMeters } from '../../location/locationFilter';
import { GRAYSCALE_MAP_STYLE } from '../../location/mapStyle';
import { usesGoogleMaps } from '../../location/mapProvider';
import { LocationRequestGate } from '../../location/requestGate';
import { useLiveLocation } from '../../location/useLiveLocation';
import { getDeviceLocationFix } from '../../location/deviceLocation';
import { DeliveryPinArtwork, DELIVERY_PIN_SIZE, DELIVERY_PIN_TIP, LiveLocationPin, LiveLocationHalo } from './components/LiveLocationPin';
import { withDeadline } from '../../utils/deadline';
import { useAuthStore } from '../../store/useAuthStore';
import { useLocationStore } from '../../store/useLocationStore';
import { useRecentSearchesStore } from '../../store/useRecentSearchesStore';
import { colors } from '../../theme/tokens';
import type { AppStackParamList } from '../../navigation/types';
import { MapLoadingState } from './components/MapLoadingState';
import { LocationCardIcon } from './components/LocationCardIcon';
import { LocationSearchField } from './components/LocationSearchField';
import { IconlyArrowLeft, IconlySearch } from '../../components/icons/iconly';

type Props = NativeStackScreenProps<AppStackParamList, 'LocationSearch'>;

const BUTTON_ACCENT = '#1447e6';

// Straight-down (pitch 0), not tilted — an earlier pass tried a 45°
// pitch to get Google's real 3D building EXTRUSION, but that's exactly
// the wrong approach for a pin-precision screen: true 3D extrusion is
// inherently zoom-dependent (the tilted camera's own viewing angle
// changes as you zoom in, and extruded buildings can clip/vanish at
// close range — confirmed, that's exactly the bug this fixes), which is
// also why Blinkit/Instamart/Zepto don't tilt their own confirm-pin map
// either. Their "box" look — and this app's own, via mapStyle.ts's
// landscape.man_made fill/stroke — is just flat 2D building footprints
// with a distinct fill color, viewed straight-down. A plain filled
// polygon never disappears at any zoom, because there's no 3D geometry
// to clip in the first place. zoom (Android/Google) and altitude
// (iOS/Apple) both describe "how close" in each SDK's own units — Camera
// accepts both at once, each platform just reads the one it understands.
const INITIAL_PITCH = 0;
const INITIAL_ZOOM = 18.5;
const INITIAL_ALTITUDE = 300;
// Kaup/outer Udupi — this app's only launch zone (CLAUDE.md) — is the
// sensible default center when no real coords were handed in yet.
const DEFAULT_CENTER = { latitude: 13.2167, longitude: 74.7469 };
// The pin follows the live blue dot (until the person drags the map or
// picks a search result) whenever the dot has moved more than this…
const FOLLOW_MIN_MOVE_M = 4;
// …but at most this often, so a stream of small refinements is one smooth
// glide, not a jittery map.
const FOLLOW_MIN_INTERVAL_MS = 1000;
// The address is looked up again only when the pin moved further than this
// from the point the shown address belongs to. Smaller moves (dot
// refinements, the map settling after the card resizes) keep the address,
// which is what stops the card from reloading over and over.
const REGEOCODE_MIN_MOVE_M = 12;
// Wait for the map to stay still this long before looking the address up.
const GEOCODE_DEBOUNCE_MS = 350;
// Upper bounds so the card can never spin forever: the address lookup
// (backend + on-device fallback) and the native camera read.
const GEOCODE_DEADLINE_MS = 12_000;
const CAMERA_READ_DEADLINE_MS = 800;
// Only worth warning about when the pin is clearly not where the person is.
const FAR_FROM_DEVICE_KM = 0.1;
// Shown next to "Use my current location" while the fix is still vague.
const VAGUE_ACCURACY_M = 25;

// Teardrop pin — replaces the old plain blue-dot-only marker, per an
// explicit ask/reference (same Google-Maps-pin-drop look). The source
// asset is a square canvas with the actual teardrop drawn inside it with
// transparent padding around it, not edge-to-edge — PIN_TIP_RATIO is
// where the tip sits within that square, needed because the true
// selected coordinate is the pin's TIP, not its visual center, so the
// image box has to be anchored by that point rather than centered the
// way a plain circle marker was. Measured directly off the real 512x512
// PNG (lowest opaque pixel row / image height), not eyeballed — the
// previous 0.87 guess was off by ~3.5px at this PIN_SIZE, which is
// exactly the "pin isn't exactly on my location" the eyeball estimate
// caused. Re-measure this if the asset URL below is ever swapped for a
// visually different pin.
const PIN_SIZE = DELIVERY_PIN_SIZE;
const PIN_TIP_RATIO = DELIVERY_PIN_TIP;

const USES_GOOGLE_MAPS = usesGoogleMaps();

export function LocationSearchScreen({ navigation, route }: Props) {
  useLanguageRender();
  const { intent, ...startingPoint } = route.params ?? {};
  const isAddressBookIntent = intent === 'address-book';

  // Guest (no accessToken) hitting the address-book flow specifically —
  // every one of its entry points (CartScreen's "Add address", the empty-
  // cart-address-sheet's "Add new", AddressListScreen, SelectLocationScreen)
  // funnels through here first, so this is the ONE place that needs the
  // guard rather than duplicating it at every call site. Left ungated for
  // every OTHER intent (plain delivery-location picking) — that's not
  // account-scoped, a guest browsing the app needs it to work same as
  // always. Same exitGuestMode() pattern ProfileScreen.tsx already
  // established: drops isGuest, RootNavigator swaps to AuthNavigator on
  // its own, no manual navigation.navigate('Login') call needed. Gating
  // HERE (before the map/search UI even renders) instead of letting a
  // guest fill in the whole pin-pick + address form only to have the
  // final POST /addresses 401 with a raw server error is the actual fix —
  // same class of bug as the earlier CartScreen/addresses-query one this
  // session, just caught before the user invests any time in the flow.
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const exitGuestMode = useAuthStore((s) => s.exitGuestMode);
  useEffect(() => {
    if (isAddressBookIntent && !accessToken) exitGuestMode();
  }, [isAddressBookIntent, accessToken, exitGuestMode]);

  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const focused = useRef(isFocused);
  useEffect(() => { focused.current = isFocused; }, [isFocused]);
  const mapRef = useRef<MapView>(null);
  const searchInputRef = useRef<TextInput>(null);
  const [query, setQuery] = useState('');
  const [center, setCenter] = useState({
    latitude: startingPoint.latitude ?? DEFAULT_CENTER.latitude,
    longitude: startingPoint.longitude ?? DEFAULT_CENTER.longitude,
  });
  const [addressLabel, setAddressLabel] = useState(startingPoint.addressLabel ?? '');
  // Bold headline on the confirm card — real named-place components via
  // reverseGeocode's own shortName (geocoding.ts's note on why this isn't
  // addressLabel.split(',')[0] anymore). No shortName arrives through
  // navigation params (callers only ever have a plain label), so this
  // starts as a reasonable guess from whatever addressLabel came in and
  // gets replaced with the real thing the moment the map settles and
  // reverse-geocodes (handleRegionSettled below).
  const [shortName, setShortName] = useState(startingPoint.addressLabel?.split(',')[0]?.trim() ?? '');
  const [city, setCity] = useState(startingPoint.city ?? '');
  const [resolving, setResolving] = useState(!startingPoint.addressLabel);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // react-native-maps' Android native view doesn't reliably resize when
  // its RN parent is a flex:1 box that's itself nested inside another
  // flex:1 box (exactly this screen's map-area/sheet split) — the map
  // stays sized to whatever it first measured (or collapses tiny) even
  // though the JS-side layout box is the right size, which is what left
  // a large blank gap between the map and the sheet with the pin/overlays
  // positioned correctly against the (correctly-sized) box but the map's
  // own tiles rendering into a much smaller area. Measuring the box and
  // handing MapView an explicit pixel height, not just flex:1, is the
  // standard workaround.
  const [mapAreaHeight, setMapAreaHeight] = useState(0);
  const [mapAreaWidth, setMapAreaWidth] = useState(0);
  // Real crash this guards against, not a defensive-programming guess:
  // react-native-maps on Android can throw a native NullPointerException
  // in MapView.applyBaseMapPadding when `mapPadding` is pushed to the
  // native view before its underlying GoogleMap object exists yet — that
  // object isn't ready until the SDK's own onMapReady fires, but this
  // component was passing a real mapPadding value from the very first
  // render (before ready). mapPadding stays undefined until onMapReady
  // sets this true; the pin/mapPadding math below is otherwise unchanged.
  const [mapReady, setMapReady] = useState(false);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);
  function retryMap() {
    setMapReady(false);
    setMapLoaded(false);
    lastFollowMoveAt.current = 0;
    lastFollowCameraTarget.current = null;
    lastFollowPadding.current = null;
    setMapAttempt(attempt => attempt + 1);
  }
  // Measured so the "current location" pill can sit just above the
  // floating card instead of a guessed fixed offset — the card's own
  // height varies (the distance-warning chip only sometimes renders).
  const [cardHeight, setCardHeight] = useState(0);
  // Gates showsUserLocation below — react-native-maps' native "my
  // location" blue dot only actually renders once the OS permission is
  // granted, and this screen can be reached two ways: via
  // LocationPermissionScreen (already asked) or straight from the
  // address book's "Change"/pin-edit flow (intent: 'address-book', never
  // asked). Requesting again when already granted is a harmless no-op —
  // this makes the dot work reliably regardless of which path got here.
  const [hasLocationPermission, setHasLocationPermission] = useState(false);
  // The live, filtered device position (useLiveLocation): the blue dot is
  // drawn from it and the pin moves to exactly this coordinate, so the two
  // always line up. Starts once location permission is granted.
  const { fix: liveFix, adoptDeviceFix } = useLiveLocation(hasLocationPermission && isFocused);
  const dotCoordinate = liveFix ? { latitude: liveFix.latitude, longitude: liveFix.longitude } : null;
  // True while the pin should stay on the blue dot: the screen opened on the
  // person's GPS position (or with no position at all) and they have not
  // dragged the map or picked a search result yet. "Use my current
  // location" turns it back on.
  const followDot = useRef(startingPoint.latitude == null || startingPoint.fromGps === true);
  const [followingDevice, setFollowingDevice] = useState(startingPoint.latitude == null || startingPoint.fromGps === true);
  const lastFollowMoveAt = useRef(0);
  const lastFollowCameraTarget = useRef<Coordinates | null>(null);
  const lastFollowPadding = useRef<number | null>(null);
  const selectedCenter = useRef(center);
  const cameraRequests = useRef(new LocationRequestGate());
  const commandedCameraTarget = useRef<Coordinates | null>(null);
  const [hasSelectedPin, setHasSelectedPin] = useState(startingPoint.latitude != null && startingPoint.longitude != null);
  const [addressFailed, setAddressFailed] = useState(false);
  const pendingAddressAt = useRef<Coordinates | null>(null);
  // The coordinate the address on the card belongs to.
  const resolvedAt = useRef<Coordinates | null>(startingPoint.addressLabel && startingPoint.latitude != null && startingPoint.longitude != null
    ? { latitude: startingPoint.latitude, longitude: startingPoint.longitude }
    : null);
  const geocodeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Live place-name suggestions as the user types — searchPlaces
  // (geocoding.ts, backend's Mappls autosuggest proxy) was already built
  // server-side but never actually wired into this screen's search bar,
  // which is why no dropdown ever showed no matter what you typed.
  const pinRequests = useRef(new LocationRequestGate());
  const navigationRequests = useRef(new LocationRequestGate());
  useEffect(() => () => {
    pinRequests.current.invalidate();
    cameraRequests.current.invalidate();
    navigationRequests.current.invalidate();
    if (geocodeTimer.current) clearTimeout(geocodeTimer.current);
  }, []);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const setLocation = useLocationStore((s) => s.setLocation);
  const addRecentSearch = useRecentSearchesStore((s) => s.add);

  // Best-effort, once: location permission powers the blue dot, the
  // "Xkm away" warning and the pin following the person's real position.
  // Never blocks anything if it is denied; the map stays where it is.
  // requestLocationPermission (geocoding.ts) waits out the post-dialog
  // settle window before any location call (its own note on the crash).
  useEffect(() => {
    requestLocationPermission()
      .then(setHasLocationPermission)
      .catch(() => setHasLocationPermission(false));
  }, []);

  // Debounced (300ms) — firing a request on every keystroke would spam
  // the backend/Mappls for no benefit; a short pause after the user stops
  // typing is what every real autosuggest UI does. Cleared to an empty
  // list for a blank/whitespace-only query rather than showing stale
  // results from whatever was typed before it got cleared.
  useEffect(() => {
    const trimmed = query.trim();
    let active = true;
    const timeout = setTimeout(() => {
      if (!trimmed) {
        setSuggestions([]);
        return;
      }
      searchPlaces(trimmed).then(rows => { if (active) setSuggestions(rows); });
    }, 300);
    return () => { active = false; clearTimeout(timeout); };
  }, [query]);

  const distanceFromCurrent = liveFix ? distanceKm(liveFix, center) : null;

  // Shared by mapPadding (below) and the pin's own vertical anchor — this
  // MUST be the same number in both places. mapPadding tells Google's
  // camera "the bottom `bottomPadding` px are obscured," so it centers
  // whatever coordinate we ask for within the REMAINING visible area
  // above that, not the full MapView box. The teardrop pin overlay used
  // to sit at a flat `top: '50%'` of the full box regardless — correct
  // only when mapPadding is zero, off by half of bottomPadding otherwise,
  // which is exactly the "pin isn't on my exact location" mismatch this
  // fixes: Google was centering the coordinate one place, our pin was
  // drawn somewhere else entirely.
  const bottomPadding = cardHeight + insets.bottom + 16 + 16;
  const pinAnchorTop = (mapAreaHeight - bottomPadding) / 2;

  // Moves the map so `coords` sits exactly under the pin tip. animateCamera
  // centres the coordinate in the area above the card (mapPadding), which is
  // exactly where the pin is drawn (pinAnchorTop).
  function queueAddress(next: Coordinates, force = false) {
    if (!focused.current) return;
    selectedCenter.current = next;
    setCenter(next);
    if (!force && pendingAddressAt.current && distanceMeters(pendingAddressAt.current, next) < REGEOCODE_MIN_MOVE_M) return;
    if (geocodeTimer.current) clearTimeout(geocodeTimer.current);
    const ticket = pinRequests.current.begin();
    pendingAddressAt.current = null;
    if (!force && resolvedAt.current && distanceMeters(resolvedAt.current, next) < REGEOCODE_MIN_MOVE_M) {
      setResolving(false);
      return;
    }
    pendingAddressAt.current = next;
    setResolving(true);
    setAddressFailed(false);
    geocodeTimer.current = setTimeout(() => { void resolveAddress(next, ticket); }, GEOCODE_DEBOUNCE_MS);
  }

  function moveCameraTo(coords: Coordinates, resetZoom: boolean) {
    cameraRequests.current.invalidate();
    const target = { latitude: coords.latitude, longitude: coords.longitude };
    setHasSelectedPin(true);
    commandedCameraTarget.current = target;
    queueAddress(target);
    mapRef.current?.animateCamera(resetZoom ? { center: target, zoom: INITIAL_ZOOM, altitude: INITIAL_ALTITUDE, heading: 0, pitch: INITIAL_PITCH } : { center: target }, { duration: resetZoom ? 400 : 300 });
  }

  function stopFollowing() {
    followDot.current = false;
    setFollowingDevice(false);
    commandedCameraTarget.current = null;
    cameraRequests.current.invalidate();
    navigationRequests.current.invalidate();
    pinRequests.current.invalidate();
    pendingAddressAt.current = null;
    if (geocodeTimer.current) clearTimeout(geocodeTimer.current);
    setResolving(true);
  }

  async function handleRegionSettled(_region: Region, details?: { isGesture?: boolean }) {
    if (details?.isGesture) stopFollowing();
    // GPS owns selection while following; an older animation completion
    // must not replace a newer location fix with its camera centre.
    if (followDot.current) return;
    // Gate before the asynchronous projection, so old native events
    // cannot replace a newer pan, search result or GPS selection.
    const ticket = cameraRequests.current.begin();
    // Project the actual overlay tip rather than assuming both map providers
    // interpret camera centre and layout margins identically.
    const coordinate = mapRef.current && mapAreaWidth > 0 && pinAnchorTop > 0
      ? await withDeadline(mapRef.current.coordinateForPoint({ x: mapAreaWidth / 2, y: pinAnchorTop }), CAMERA_READ_DEADLINE_MS).catch(() => null)
      : null;
    if (!focused.current || !cameraRequests.current.current(ticket)) return;
    if (!coordinate || !Number.isFinite(coordinate.latitude) || !Number.isFinite(coordinate.longitude)) {
      setAddressFailed(true);
      setResolving(false);
      setError('Couldn’t read this spot. Move the map slightly or use your current location.');
      return;
    }
    const next = { latitude: coordinate.latitude, longitude: coordinate.longitude };
    // A completion from an interrupted animation can arrive after a new
    // command. It must not snap the selection back to the old camera target.
    if (commandedCameraTarget.current && distanceMeters(commandedCameraTarget.current, next) > 2) return;
    commandedCameraTarget.current = null;
    if (!hasSelectedPin && followDot.current) return;
    setHasSelectedPin(true);
    queueAddress(next);
  }

  async function resolveAddress(next: Coordinates, ticket: number) {
    try {
      const resolved = await withDeadline(reverseGeocode(next), GEOCODE_DEADLINE_MS);
      if (!focused.current || !pinRequests.current.current(ticket)) return;
      if (resolved.resolved === false || !resolved.addressLabel.trim()) throw new Error('Address unavailable');
      resolvedAt.current = next;
      setError(null);
      setAddressFailed(false);
      setAddressLabel(resolved.addressLabel); setShortName(resolved.shortName); setCity(resolved.city);
    } catch {
      if (!focused.current || !pinRequests.current.current(ticket)) return;
      // A failed lookup must never leave the previous pin's address attached.
      resolvedAt.current = null;
      const pinned = `${next.latitude.toFixed(5)}, ${next.longitude.toFixed(5)}`;
      setAddressLabel(pinned); setShortName('Pinned location'); setCity('');
      setAddressFailed(true);
      setError('Couldn’t find this address. Retry or move the pin slightly.');
    } finally {
      if (pinRequests.current.current(ticket)) { pendingAddressAt.current = null; setResolving(false); }
    }
  }

  async function resolveAndGoTo(label: string) {
    stopFollowing();
    const ticket = navigationRequests.current.begin();
    setError(null);
    try {
      const coords = await geocodeAddress(label);
      if (!focused.current || !navigationRequests.current.current(ticket)) return;
      if (!coords) {
        setError("Couldn't find that location. Try a different search.");
        if (hasSelectedPin) queueAddress(selectedCenter.current); else setResolving(false);
        return;
      }
      followDot.current = false;
      moveCameraTo(coords, true);
      addRecentSearch({ label, ...coords });
    } catch {
      if (navigationRequests.current.current(ticket)) {
        setError('Search failed. Please try again.');
        if (hasSelectedPin) queueAddress(selectedCenter.current); else setResolving(false);
      }
    }
  }

  function handleSearch() {
    const trimmed = query.trim();
    if (!trimmed) return;
    setSuggestions([]);
    void resolveAndGoTo(trimmed);
  }

  function handleSelectSuggestion(label: string) {
    setQuery(label);
    setSuggestions([]);
    searchInputRef.current?.blur();
    void resolveAndGoTo(label);
  }

  async function handleGoToCurrentLocation() {
    const ticket = navigationRequests.current.begin();
    setError(null);
    try {
      const granted = hasLocationPermission || (await requestLocationPermission());
      if (!granted) throw new Error('Location permission denied');
      setHasLocationPermission(true);
      const deviceFix = await getDeviceLocationFix({ fresh: true });
      if (!focused.current || !navigationRequests.current.current(ticket)) return;
      const coords = adoptDeviceFix(deviceFix);
      followDot.current = true;
      setFollowingDevice(true);
      lastFollowCameraTarget.current = coords;
      // eslint-disable-next-line react-hooks/purity -- Read inside the explicit location action, never during render.
      lastFollowMoveAt.current = Date.now();
      moveCameraTo(coords, true);
    } catch {
      if (navigationRequests.current.current(ticket)) setError('Could not get your location. Please try searching instead.');
    }
  }

  async function handleConfirm() {
    if (resolving || confirming || !hasSelectedPin || !resolvedAt.current || addressFailed
      || distanceMeters(resolvedAt.current, selectedCenter.current) >= REGEOCODE_MIN_MOVE_M) return;
    setConfirming(true);
    const owner = useAuthStore.getState().sessionEpoch;
    const ticket = navigationRequests.current.begin();
    const currentConfirmation = () => focused.current && navigationRequests.current.current(ticket)
      && useAuthStore.getState().sessionEpoch === owner
      && distanceMeters(center, selectedCenter.current) < REGEOCODE_MIN_MOVE_M;
    try {
      if (intent === 'address-book') {
        const addresses = await fetchAddresses();
        if (!currentConfirmation()) return;
        const existing = matchSavedAddress(addresses, center);
        if (existing) {
          await setDefaultAddress(existing.id);
          if (!currentConfirmation()) return;
          await setLocation({ ...center, addressLabel, city, source: 'manual' });
          await queryClient.invalidateQueries({ queryKey: ['addresses', useAuthStore.getState().customerId] });
          navigation.goBack();
          return;
        }
        // A real saved address, not the ambient "what area am I browsing"
        // location — AddressFormScreen collects the rest (name/phone/
        // landmark/label/instructions) and is the one that actually POSTs
        // it. Pushed, not reset — Checkout (further back in this same
        // stack) is where this flow needs to land afterward.
        navigation.navigate('AddressForm', { ...center, addressLabel, city });
        return;
      }
      await setLocation({ ...center, addressLabel, city, source: followingDevice ? 'device' : 'manual' });
      navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
    } catch {
      if (!currentConfirmation()) return;
      setError('Could not confirm this address. Please check your connection and try again.');
    } finally {
      setConfirming(false);
    }
  }

  useEffect(() => {
    if (isFocused) {
      if (hasSelectedPin) queueAddress(selectedCenter.current);
      return;
    }
    pinRequests.current.invalidate();
    cameraRequests.current.invalidate();
    navigationRequests.current.invalidate();
    pendingAddressAt.current = null;
    if (geocodeTimer.current) clearTimeout(geocodeTimer.current);
  // This effect intentionally runs on focus transitions; address changes
  // already schedule their own lookup via queueAddress.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFocused]);
  // Keep the pin on the blue dot while following: the first fix centres
  // the map on it, later (filtered) refinements glide it there.
  useEffect(() => {
    // onMapReady can precede the first rendered map and the address card's
    // layout. Camera commands issued then were lost on Android, leaving the
    // address at GPS but the map kilometres away until an explicit recenter.
    if (!liveFix || !followDot.current || !mapReady || !mapLoaded || !isFocused
      || cardHeight === 0 || mapAreaHeight <= bottomPadding) return;
    const isFirstMove = lastFollowMoveAt.current === 0;
    const paddingChanged = lastFollowPadding.current !== bottomPadding;
    // Selection tracks every refinement, independently of camera throttling.
    if (distanceMeters(selectedCenter.current, liveFix) > 0.01) queueAddress(liveFix);
    if (!isFirstMove && !paddingChanged && lastFollowCameraTarget.current
      && distanceMeters(lastFollowCameraTarget.current, liveFix) < FOLLOW_MIN_MOVE_M) return;
    // eslint-disable-next-line react-hooks/purity -- Location-follow effect timestamp, never a render value.
    const now = Date.now();
    if (!isFirstMove && !paddingChanged && now - lastFollowMoveAt.current < FOLLOW_MIN_INTERVAL_MS) return;
    const frame = requestAnimationFrame(() => {
      if (!focused.current || !followDot.current) return;
      lastFollowMoveAt.current = now;
      lastFollowCameraTarget.current = liveFix;
      lastFollowPadding.current = bottomPadding;
      moveCameraTo(liveFix, isFirstMove);
    });
    return () => cancelAnimationFrame(frame);
  // Camera commands are triggered only by position/readiness changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveFix, mapReady, mapLoaded, isFocused, cardHeight, mapAreaHeight, bottomPadding, center]);


  // After every hook above (Rules of Hooks — an early return before them
  // would call a different number of hooks on the render that flips this
  // true, which React doesn't allow). See this file's own note next to
  // the accessToken/exitGuestMode declarations for why this check exists.
  if (isAddressBookIntent && !accessToken) return null;

  return (
    <DismissKeyboardView>
      <View className="flex-1 bg-white">
        <StatusBar style="dark" />
        {/* Map area is its own flex:1 box now, not a full-screen layer the
            sheet floats on top of — per an explicit ask, the map must
            never render underneath the sheet at all. Every overlay below
            (scrims, pin, callout, header, search bar, error, current-
            location pill) is a child of THIS box, not the outer screen,
            so `top: '50%'`-style centering keeps resolving against the
            map's own actual visible area instead of the whole screen. */}
        <View testID="map-area" className="flex-1 bg-[#F4F5F7]" onLayout={(e) => {
          setMapAreaHeight(e.nativeEvent.layout.height);
          setMapAreaWidth(e.nativeEvent.layout.width);
        }}>
        {mapAreaHeight > 0 && <MapView
          key={`map-${mapAttempt}`}
          ref={mapRef}
          style={{ width: '100%', height: mapAreaHeight, backgroundColor: '#F4F5F7' }}
          userInterfaceStyle="light"
          loadingEnabled
          loadingBackgroundColor="#F4F5F7"
          loadingIndicatorColor="#155DFC"
          onMapLoaded={() => setMapLoaded(true)}
          provider={USES_GOOGLE_MAPS ? PROVIDER_GOOGLE : undefined}
          customMapStyle={USES_GOOGLE_MAPS ? GRAYSCALE_MAP_STYLE : undefined}
          mapType={USES_GOOGLE_MAPS ? 'standard' : 'mutedStandard'}
          // Reserves the floating card's own footprint so Google's
          // mandatory attribution logo (bottom-left, can't be hidden or
          // recolored — it's a fixed overlay the SDK draws itself, not
          // something a JSON style can touch) renders ABOVE the card
          // instead of getting cropped/covered behind it. mapPadding is
          // the correct react-native-maps API for this — it insets where
          // the SDK positions its own built-in UI (logo, compass), not
          // just a visual crop.
          mapPadding={mapReady ? { top: 0, right: 0, bottom: bottomPadding, left: 0 } : undefined}
          // Also resolves the starting point: the first "settled" event is
          // not guaranteed on every device, and without it the card would
          // wait for an address forever.
          onMapReady={() => {
            setMapReady(true);
            if (!USES_GOOGLE_MAPS) setMapLoaded(true);
            if (hasSelectedPin) queueAddress(selectedCenter.current);
          }}
          // initialCamera, not initialRegion — a Region has no pitch/zoom
          // concept at all, only a lat/lng delta "span", which is exactly
          // why the 3D buildings weren't showing regardless of how tight
          // that span was made.
          initialCamera={{ center, pitch: INITIAL_PITCH, heading: 0, zoom: INITIAL_ZOOM, altitude: INITIAL_ALTITUDE }}
          // Caps how far out this screen can zoom — per an explicit ask,
          // and it also sidesteps Google's own default blue "world view"
          // ocean/base color that only appears once you zoom out past
          // roughly city level, which this file's own mapStyle.ts doesn't
          // (and shouldn't need to) style. 14 still shows several
          // surrounding blocks, which is plenty for a pin-precision
          // confirm screen — nobody needs to zoom out to city-scale here.
          minZoomLevel={14}
          // Fabric sends both limits together. With only a minimum, its
          // default maximum is 0 and Google Maps iOS raises NSRangeException.
          maxZoomLevel={21}
          // A drag means the person is placing the pin themselves: stop
          // following the blue dot and drop any pending address lookup.
          onPanDrag={stopFollowing}
          onRegionChangeComplete={handleRegionSettled}
          // The map SDK's own blue dot is off: it draws every raw fix (the
          // jumping dot) from its own location source, so it never matched
          // the pin. The dot below is drawn from useLiveLocation instead.
          showsUserLocation={false}
          showsMyLocationButton={false}
          // Back on (was false) — per an explicit ask/reference (Blinkit/
          // Flipkart's own pin-confirm map shows real shaded building
          // depth, which only Google's native buildings layer can draw;
          // mapStyle.ts's own note explains why a flat JSON fill/stroke
          // can't reproduce it). This was disabled earlier because it
          // still disappeared at close zoom even at pitch: 0 — if that
          // recurs, it's this prop, not mapStyle.ts, to revisit.
          showsBuildings
        >
          {followingDevice && dotCoordinate && <LiveLocationPin coordinate={dotCoordinate} />}
          {liveFix && dotCoordinate ? (
            <LiveLocationHalo coordinate={dotCoordinate} />
          ) : null}
        </MapView>}
        {!mapLoaded && <MapLoadingState key={`loading-${mapAttempt}`} onRetry={retryMap} />}

        {/* Subtle scrim over the whole map — pure decoration (masking, not a
            real map layer), keeps the pin/callout/sheet as the visual focus
            instead of competing with full-saturation map tiles underneath.
            Heavier toward the bottom, where the white sheet sits, so the
            map fades out right where it meets that sheet rather than
            cutting off abruptly. */}
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.16)']}
          locations={[0, 0.45, 1]}
          className="absolute inset-0"
        />

        {/* Solid white header panel — per a later explicit ask/reference,
            replacing the earlier translucent map-shows-through wash (that
            was legible but read as unfinished/patchy). Square bottom edge,
            no shadow/card-like corner — a CSS-mask-style fade (solid white
            block, then a short gradient dissolving to transparent) blends
            it straight into the map instead of cutting a hard rounded line,
            which is what actually reads as premium rather than a floating
            card stacked on top of the map. */}
        <View pointerEvents="none" style={{ height: insets.top + 44 }} className="absolute left-0 right-0 top-0 bg-white" />
        <LinearGradient
          pointerEvents="none"
          colors={['#FFFFFF', 'rgba(255,255,255,0)']}
          style={{ position: 'absolute', left: 0, right: 0, top: insets.top + 44, height: 28 }}
        />

        {/* The pin itself, anchored by its TIP (not its center) to the
            map's own visually-centered point — see this file's own
            bottomPadding/pinAnchorTop note above for why that's
            `pinAnchorTop`, not a flat `top: '50%'` (only correct when
            mapPadding is zero). marginTop shifts the box up by
            PIN_TIP_RATIO's own fraction of its height on top of that,
            same reasoning as before. */}
        {mapLoaded && (!followingDevice || !dotCoordinate) && <View
          testID="manual-location-pin"
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: pinAnchorTop,
            left: '50%',
            width: PIN_SIZE,
            height: PIN_SIZE,
            marginLeft: -PIN_SIZE / 2,
            marginTop: -PIN_SIZE * PIN_TIP_RATIO,
          }}
        >
          <DeliveryPinArtwork />
        </View>}

        {/* Title is its own absolutely-centered layer (not a flex sibling
            of the back button) so it centers on the screen regardless of
            the back button's width — a flex-row would center it in the
            remaining space next to the button instead. */}
        {/* Back button and search bar are one flex row (not two independent
            absolutely-positioned Views each guessing the same top offset) —
            that's what guarantees they sit on the exact same line instead
            of relying on two separate `top` values happening to match. */}
        <View style={{ top: insets.top + 12 }} className="absolute left-4 right-4 flex-row items-center gap-2.5">
          <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.6aadac2f2b7a6b8e", undefined, "Go back")}
            onPress={() => navigation.canGoBack()
              ? navigation.goBack()
              : navigation.replace('LocationPermission')}
            hitSlop={12}
            style={{ width: 48, height: 48, flexShrink: 0 }}
            className="items-center justify-center rounded-2xl border border-[#DDE1E6] bg-white"
          >
            <IconlyArrowLeft size={24} color={colors.ink} />
          </Pressable>

          <View style={{ flex: 1, minWidth: 0 }}>
            <LocationSearchField inputRef={searchInputRef} value={query} onChangeText={setQuery} onSubmit={handleSearch} />
          </View>
        </View>

        {/* The actual "place suggestion" dropdown — searchPlaces
            (geocoding.ts) hits the backend's already-built Mappls
            autosuggest proxy, debounced above; this is just the missing
            piece that renders what it returns. Text-only labels (that
            route's own note explains why Mappls's free tier gives no
            coordinates) — tapping one still resolves through the same
            on-device geocodeAddress every other search does. */}
        {suggestions.length > 0 ? (
          <View
            style={{ top: insets.top + 68 }}
            className="absolute left-4 right-4 overflow-hidden rounded-2xl bg-white shadow-sm shadow-black/10"
          >
            {suggestions.map((label, i) => (
              <Pressable
                key={label}
                onPress={() => handleSelectSuggestion(label)}
                className={`flex-row items-center gap-3 px-4 py-3 ${i > 0 ? 'border-t border-mist' : ''}`}
              >
                <IconlySearch size={18} color="#6B7280" />
                <Text className="flex-1 text-[14px] text-ink" numberOfLines={1}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {error ? (
          <View style={{ top: insets.top + 68 }} className="absolute left-4 right-4 rounded-xl bg-danger/10 px-4 py-2">
            <Text className="text-[13px] text-danger">{error}</Text>
          </View>
        ) : null}

        {/* Centered horizontally now (left-0 right-0 + items-center on
            this wrapper), not right-4 — per an explicit reference. bottom-8
            is a fixed offset off the MAP AREA's own bottom edge, not
            sheetHeight-derived, since the sheet is no longer an overlay
            floating on top of the map (it's a normal-flow sibling below
            this whole box now), so there's nothing left to measure/avoid
            overlapping. White pill, blue icon+text directly (no separate
            icon badge) — matches the reference's plain "Use my current
            location" pill exactly. */}
        <View
          pointerEvents="box-none"
          style={{ bottom: cardHeight + insets.bottom + 16 + 16 }}
          className="absolute left-0 right-0 items-center"
        >
          <Pressable
            onPress={handleGoToCurrentLocation}
            className="flex-row items-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-sm shadow-black/15"
          >
            <AppIcon icon={GpsSignal01Icon} size={18} color={BUTTON_ACCENT} />
            <Text className="text-sm font-semibold" style={{ color: BUTTON_ACCENT }}>
              {translateUI("ui.dc9080f6a572140b", undefined, "Use my current location")}{liveFix && liveFix.accuracy > VAGUE_ACCURACY_M ? translateUI("ui.1e939cea56076ba3", {value1: Math.round(liveFix.accuracy)}, " (±{value1} m)") : ''}
            </Text>
          </Pressable>
        </View>
        </View>

        {/* Floating card again — per a later explicit ask/reference (the
            Zepto-style card that floats over the map with visible margin
            and map peeking around all four edges), overriding the earlier
            full-bleed/normal-flow version this file used to have. All four
            corners rounded (not just the top), positioned absolute with
            real left/right/bottom margin instead of sitting flush against
            the screen edges. */}
        <View
          testID="location-address-card"
          // Only grows: every change moves mapPadding and the camera, so a
          // card that shrank and grew with each address re-centred the map
          // (and re-loaded the address) again and again.
          onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); setCardHeight((prev) => (h > prev ? h : prev)); }}
          className="absolute bottom-0 left-4 right-4 overflow-hidden rounded-3xl shadow-lg shadow-black/25"
          style={{ marginBottom: insets.bottom + 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' }}
        >
          {/* Real "liquid glass" — expo-blur's native BlurView (already a
              dependency, works on both platforms unlike iOS-only UIBlurEffect
              tricks) blurs the map showing through underneath, then a light
              translucent white wash on top keeps text legible without going
              fully opaque. A plain semi-transparent bg-white alone (no real
              blur) would just look like dirty glass, not frosted glass — the
              blur is what actually sells the effect. */}
          <BlurView intensity={45} tint="light" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.35)' }]} />

          {/* Header band is a slightly darker glass strip across the card's
              own top, not plain white — that's what gives the card its
              layered look in the reference instead of reading as one flat
              block. */}
          <View className="border-b border-white/40 px-5 py-3.5" style={{ backgroundColor: 'rgba(0,0,0,0.04)' }}>
            <Text className="text-[14.5px] font-semibold text-ink/60">{translateUI("ui.4491541b2b1a015b", undefined, "Order will be delivered here")}</Text>
          </View>

          <View className="gap-4 px-5 pb-5 pt-4">
            {/* One single white card now, not two separate rounded boxes
                stacked with a gap — the address row and the distance line
                are one visual unit, not two unrelated pieces of info. */}
            <View className="rounded-2xl bg-white p-3">
              <View className="flex-row items-center gap-3">
                <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F3F4F6]">
                  <LocationCardIcon size={28} />
                </View>
                <View className="min-w-0 flex-1">
                  {/* Text stays mounted through a resolve — previously this
                      swapped the whole block out for a plain "Locating…"
                      Text while resolving was true, which fired on every
                      single drag-settle and is exactly the visible
                      title/subtitle "blink" this was asked to fix. The
                      previous settle's real text now stays on screen
                      un-swapped while the next one resolves; the small
                      spinner below is the only thing that comes and goes. */}
                  <View className="flex-row items-center gap-1.5">
                    <Text className="flex-1 text-[17px] font-bold text-ink" numberOfLines={1}>
                      {shortName || 'Move the pin to your location'}
                    </Text>
                    {resolving ? <ActivityIndicator size="small" color={colors.ink} /> : null}
                  </View>
                  {/* Full address below — geocoding.ts's own
                      reverseGeocode result, not a slice of it (shortName
                      above already carries the headline; this line
                      shows the complete real address, same as Blinkit/
                      Instamart's own confirm card). Only rendered when
                      there's real content — Google's reverse-geocode
                      sometimes returns just a single short place name
                      with no more to add (sparse rural data, this
                      file's own note on Plus-Code fallbacks elsewhere),
                      and an empty subtitle line still took up its own
                      row, reading as "the address is broken" rather
                      than "there's just nothing more to show". */}
                  {/* Fixed two-line height so the card keeps its size
                      whichever address is shown. */}
                  <Text className="text-[14px] leading-[19px] text-ink/45" numberOfLines={2} style={{ height: 38 }}>
                    {resolving ? translateUI("ui.fd85c1d7dd89a2e6", undefined, "Finding the address for this pin…") : addressLabel || 'Choose your current location or search an address.'}
                  </Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.4523dea422682aa1", undefined, "Change delivery location")}
                  onPress={() => searchInputRef.current?.focus()}
                  hitSlop={6}
                  className="h-11 min-w-[80px] shrink-0 items-center justify-center rounded-xl border border-[#D9E4FF] bg-[#EEF3FF] px-3"
                >
                  <Text className="text-[14px] font-semibold" style={{ color: BUTTON_ACCENT }}>
                    {translateUI("ui.c0bf75bd78bf9572", undefined, "Change")}</Text>
                </Pressable>
              </View>

              {distanceFromCurrent !== null && distanceFromCurrent > FAR_FROM_DEVICE_KM ? (
                <Text className="mt-2.5 text-[12.5px] font-medium text-red-600">
                  {translateUI("ui.6a5931a3e05ea4c4", undefined, "This pin is ")}{formatDistance(distanceFromCurrent)} {translateUI("ui.a9dfa694e61aad4a", undefined, " from your current location")}</Text>
              ) : null}
            </View>

            {addressFailed ? (
              <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.6c2d271a4052b925", undefined, "Retry address lookup")}
                onPress={() => queueAddress(selectedCenter.current, true)}>
                <Text className="text-center text-sm font-semibold" style={{ color: BUTTON_ACCENT }}>{translateUI("ui.6c2d271a4052b925", undefined, "Retry address lookup")}</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={handleConfirm}
              disabled={resolving || confirming || !hasSelectedPin || addressFailed}
              className="flex-row items-center justify-center gap-2 rounded-2xl py-4"
              style={{ backgroundColor: resolving || confirming || !hasSelectedPin || addressFailed ? `${BUTTON_ACCENT}80` : BUTTON_ACCENT }}
            >
              {confirming ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="text-lg font-semibold text-white">{translateUI("ui.77e34dbfc560a691", undefined, "Confirm Location")}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </DismissKeyboardView>
  );
}
