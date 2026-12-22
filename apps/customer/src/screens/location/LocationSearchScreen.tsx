import { savedSendContact, sendSelectionCurrent } from '../../features/send-route/addressSelection';
import { useSendRouteStore } from '../../features/send-route/store';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../../features/language/LocalizedText";
import { translateCopy, translateUI, useLanguageRender } from "../../features/language/translate";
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

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAddresses, setDefaultAddress } from '../../api/addresses';
import { matchSavedAddress, savedAddressesAtPin } from '../../features/delivery-address/matchSavedAddress';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import MapView, { PROVIDER_GOOGLE, type Region } from 'react-native-maps';
import { BuildingOutline } from './components/BuildingOutline';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused, useNavigationState } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { IconlySend } from '../../components/icons/IconlySend';
import { CurrentLocationIcon } from './components/CurrentLocationIcon';
import { LocationPulse } from './components/LocationPulse';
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
import { DeliveryPinArtwork, DELIVERY_PIN_SIZE, DELIVERY_PIN_TIP, LiveLocationHalo } from './components/LiveLocationPin';
import { withDeadline } from '../../utils/deadline';
import { useAuthStore } from '../../store/useAuthStore';
import { useLocationStore } from '../../store/useLocationStore';
import { useRecentSearchesStore } from '../../store/useRecentSearchesStore';
import { colors } from '../../theme/tokens';
import type { AppStackParamList } from '../../navigation/types';
import { MapLoadingState } from './components/MapLoadingState';
import { addressFlowReturnCount } from '../address/details/addressDetailsModel';
import { MapDeliveryPanel, type PinCoverage } from './components/MapDeliveryPanel';
import { nearbyStoresQuery } from '../home/nearby-stores/nearbyStoresQuery';
import { LocationSearchField } from './components/LocationSearchField';
import { IconlyArrowLeft, IconlySearch } from '../../components/icons/iconly';

type Props = NativeStackScreenProps<AppStackParamList, 'LocationSearch'>;


// Keep a straight-down camera for precise placement. Android starts close
// enough to distinguish individual houses; recenter restores the same zoom.
const INITIAL_PITCH = 0;
const INITIAL_ZOOM = Platform.OS === 'android' ? 19 : 18.5;
const INITIAL_ALTITUDE = 300;
// Kaup/outer Udupi — this app's only launch zone (CLAUDE.md) — is the
// sensible default center when no real coords were handed in yet.
const DEFAULT_CENTER = { latitude: 13.2167, longitude: 74.7469 };
// Lock-on, the way quick-commerce pickers behave: the pin lands on the first
// fix at least this precise (coarser network fixes are never shown)…
const LOCK_ACCURACY_M = 50;
// Better readings refine the starting position; subsequent filtered movement
// follows the device until the user pans or selects a manual location.
const BETTER_FIX_RATIO = 0.6;
const FOLLOW_MIN_MOVE_M = 4;
const SETTLED_ACCURACY_M = 15;
// Stop waiting for a precise fix and show the map anyway.
const LOCATE_TIMEOUT_MS = 10_000;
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

// The SVG's ground-contact point stays on the coordinate read under the
// visible pin, including after the full-width footer changes height.
const PIN_SIZE = DELIVERY_PIN_SIZE;
const PIN_TIP_RATIO = DELIVERY_PIN_TIP;

const USES_GOOGLE_MAPS = usesGoogleMaps();

export function LocationSearchScreen({ navigation, route }: Props) {
  useLanguageRender();
  const { intent, sendSelection, skipPermissionPrompt = false, ...startingPoint } = route.params ?? {};
  const startsAtDevice = startingPoint.latitude == null || startingPoint.fromGps === true;
  const isAddressBookIntent = intent === 'address-book' && !sendSelection;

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
  const accessToken = useAuthStore((s) => s.accessToken);
  const customerId = useAuthStore((s) => s.customerId);
  const exitGuestMode = useAuthStore((s) => s.exitGuestMode);
  useEffect(() => {
    if (isAddressBookIntent && !accessToken) exitGuestMode();
  }, [isAddressBookIntent, accessToken, exitGuestMode]);

  const queryClient = useQueryClient();
  const checkSavedAddresses = isAddressBookIntent && !startingPoint.returnToAddressForm && !!accessToken && !!customerId;
  const savedAddressesQuery = useQuery({
    queryKey: ['addresses', customerId], queryFn: fetchAddresses,
    enabled: checkSavedAddresses, staleTime: 30_000,
  });
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  // The transparent details sheet still displays this map underneath it.
  // Keep its GPS watch warm until that sheet closes; selection changes remain
  // focus-gated, so typing an address cannot move the chosen delivery point.
  const detailsCoveringMap = useNavigationState(state => {
    const mapIndex = state.routes.findIndex(item => item.key === route.key);
    return mapIndex >= 0 && state.index === mapIndex + 1
      && state.routes[state.index].name === 'AddressForm';
  });
  const focused = useRef(isFocused);
  useEffect(() => { focused.current = isFocused; }, [isFocused]);
  const mapRef = useRef<MapView>(null);
  // True while a finger is moving the map (the building outline hides).
  const [panning, setPanning] = useState(false);
  const searchInputRef = useRef<TextInput>(null);
  const [query, setQuery] = useState('');
  const [center, setCenter] = useState({
    latitude: startingPoint.latitude ?? DEFAULT_CENTER.latitude,
    longitude: startingPoint.longitude ?? DEFAULT_CENTER.longitude,
  });
  const [addressLabel, setAddressLabel] = useState(startsAtDevice ? '' : startingPoint.addressLabel ?? '');
  // Bold headline on the confirm card — real named-place components via
  // reverseGeocode's own shortName (geocoding.ts's note on why this isn't
  // addressLabel.split(',')[0] anymore). No shortName arrives through
  // navigation params (callers only ever have a plain label), so this
  // starts as a reasonable guess from whatever addressLabel came in and
  // gets replaced with the real thing the moment the map settles and
  // reverse-geocodes (handleRegionSettled below).
  const [shortName, setShortName] = useState(startsAtDevice ? '' : startingPoint.addressLabel?.split(',')[0]?.trim() ?? '');
  const [city, setCity] = useState(startsAtDevice ? '' : startingPoint.city ?? '');
  const [resolving, setResolving] = useState(startsAtDevice || !startingPoint.addressLabel);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(
    skipPermissionPrompt && startsAtDevice ? 'Location access is off. Enable it or search for your address.' : null,
  );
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
    placedAccuracy.current = Infinity;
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
  const { fix: liveFix, adoptDeviceFix } = useLiveLocation(hasLocationPermission && (isFocused || detailsCoveringMap), startsAtDevice);
  const dotCoordinate = liveFix ? { latitude: liveFix.latitude, longitude: liveFix.longitude } : null;
  // True while the pin should stay on the blue dot: the screen opened on the
  // person's GPS position (or with no position at all) and they have not
  // dragged the map or picked a search result yet. "Use my current
  // location" turns it back on.
  const followDot = useRef(startsAtDevice);
  const [followingDevice, setFollowingDevice] = useState(startsAtDevice);
  const lastFollowMoveAt = useRef(0);
  // Where the pin was placed from GPS, and how precise that reading was.
  const lastFollowCameraTarget = useRef<Coordinates | null>(null);
  const placedAccuracy = useRef(Infinity);
  // Opening on the person's position: cover the map until the pin is on a
  // precise fix, so it never shows the default area and then flies away.
  const [located, setLocated] = useState(!startsAtDevice);
  const [permissionChecked, setPermissionChecked] = useState(skipPermissionPrompt);
  const [locateTimedOut, setLocateTimedOut] = useState(false);
  useEffect(() => {
    if (located) return;
    const timer = setTimeout(() => {
      setLocateTimedOut(true);
      setError('Could not get a precise location yet. Tap Current location to retry, or search for your address.');
    }, LOCATE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [located]);
  const lastFollowPadding = useRef<number | null>(null);
  const selectedCenter = useRef(center);
  const cameraRequests = useRef(new LocationRequestGate());
  const commandedCameraTarget = useRef<Coordinates | null>(null);
  // A search lands on the area's centre, not the door: ask once for a drag
  // before confirming a pin nobody has moved since the search.
  const [searchPin, setSearchPin] = useState<'off' | 'unmoved' | 'asked'>('off');
  const [hasSelectedPin, setHasSelectedPin] = useState(!startsAtDevice && startingPoint.latitude != null && startingPoint.longitude != null);
  const [addressFailed, setAddressFailed] = useState(false);
  const pendingAddressAt = useRef<Coordinates | null>(null);
  // The coordinate the address on the card belongs to.
  const resolvedAt = useRef<Coordinates | null>(!startsAtDevice && startingPoint.addressLabel && startingPoint.latitude != null && startingPoint.longitude != null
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
  const savedLocation = useLocationStore((s) => s.location);
  const setLocation = useLocationStore((s) => s.setLocation);
  const addRecentSearch = useRecentSearchesStore((s) => s.add);
  const canSkipOnboarding = !isAddressBookIntent && !sendSelection && !savedLocation;

  function handleSkipOnboarding() {
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  }

  // Best-effort, once: location permission powers the blue dot, the
  // "Xkm away" warning and the pin following the person's real position.
  // Never blocks anything if it is denied; the map stays where it is.
  // requestLocationPermission (geocoding.ts) waits out the post-dialog
  // settle window before any location call (its own note on the crash).
  useEffect(() => {
    if (skipPermissionPrompt) return;
    let active = true;
    requestLocationPermission()
      .then(granted => {
        if (!active) return;
        setHasLocationPermission(granted);
        if (!granted && startsAtDevice) setError('Location access is off. Enable it or search for your address.');
      })
      .catch(() => { if (active) setHasLocationPermission(false); })
      .finally(() => { if (active) setPermissionChecked(true); });
    return () => { active = false; };
  }, [startsAtDevice, skipPermissionPrompt]);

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
  // Reuse Home's coordinate-scoped coverage cache after the pin settles. An
  // empty successful response means outside coverage; network errors do not.
  const coverageQuery = useQuery({
    ...nearbyStoresQuery({ ...center, addressLabel, city }),
    enabled: !sendSelection && isFocused && hasSelectedPin && !resolving && !addressFailed,
  });
  const coverage: PinCoverage = resolving || !hasSelectedPin ? 'checking'
    : sendSelection ? 'available'
    : coverageQuery.isError ? 'error'
    : !coverageQuery.isSuccess ? 'checking'
    : coverageQuery.data.length > 0 ? 'available' : 'unavailable';
  const savedAtPin = checkSavedAddresses && hasSelectedPin && !resolving
    ? savedAddressesAtPin(savedAddressesQuery.data ?? [], center) : [];
  const selectedSavedAddress = savedAtPin.find(item => item.id === route.params?.selectedAddressId) ?? savedAtPin[0];
  const checkingSavedAddresses = checkSavedAddresses && !savedAddressesQuery.isSuccess;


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
  const bottomPadding = cardHeight + 16;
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
    // A new GPS/address-card layout can interrupt an in-flight recenter. Keep
    // the detail zoom in follow mode instead of cancelling it with center-only
    // commands before the first zoom animation finishes.
    const detailZoom = resetZoom || followDot.current;
    mapRef.current?.animateCamera(detailZoom ? { center: target, zoom: INITIAL_ZOOM, altitude: INITIAL_ALTITUDE, heading: 0, pitch: INITIAL_PITCH } : { center: target }, { duration: resetZoom ? 400 : 300 });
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
    setPanning(false);
    if (details?.isGesture) { stopFollowing(); setSearchPin('off'); }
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
      setSearchPin('unmoved');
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
    setSearchPin('off');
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
      placedAccuracy.current = coords.accuracy;
      setLocated(true);
      // eslint-disable-next-line react-hooks/purity -- Read inside the explicit location action, never during render.
      lastFollowMoveAt.current = Date.now();
      moveCameraTo(coords, true);
    } catch {
      if (navigationRequests.current.current(ticket)) setError('Could not get your location. Please try searching instead.');
    }
  }

  async function handleConfirm() {
    if (coverage !== 'available' || resolving || confirming || !hasSelectedPin || !resolvedAt.current || addressFailed
      || distanceMeters(resolvedAt.current, selectedCenter.current) >= REGEOCODE_MIN_MOVE_M) return;
    if (checkingSavedAddresses || (savedAtPin.length > 0 && !selectedSavedAddress)) return;
    if (searchPin === 'unmoved') { setSearchPin('asked'); return; }
    setConfirming(true);
    const owner = useAuthStore.getState().sessionEpoch;
    const ticket = navigationRequests.current.begin();
    const currentConfirmation = () => focused.current && navigationRequests.current.current(ticket)
      && useAuthStore.getState().sessionEpoch === owner
      && distanceMeters(center, selectedCenter.current) < REGEOCODE_MIN_MOVE_M;
    try {
      if (sendSelection) {
        if (!sendSelectionCurrent(sendSelection, owner)) { setError('This location selection has expired. Go back and choose the location again.'); return; }
        const formParams = { ...center, addressLabel, city, sendSelection };
        if (route.params?.returnToAddressForm) {
          navigation.popTo('AddressForm', formParams, { merge: true });
          return;
        }
        // Reuse only the recipient explicitly chosen from the saved list.
        // A new pin, even at a shared apartment building, needs its own details.
        if (route.params?.selectedAddressId) {
          const addresses = await fetchAddresses();
          if (!currentConfirmation() || !sendSelectionCurrent(sendSelection, owner)) return;
          const chosen = addresses.find(address => address.id === route.params?.selectedAddressId);
          const existing = chosen ? matchSavedAddress([chosen], center) : null;
          const contact = existing ? savedSendContact(existing) : null;
          if (existing && contact && existing.line1?.trim()) {
            const accepted = useSendRouteStore.getState().confirm(sendSelection, { ...center, addressLabel: existing.line1, city, addressId: existing.id, mapAddress: addressLabel }, owner, contact, existing.delivery_instructions ?? '');
            if (accepted) navigation.popTo(sendSelection.returnTo ?? 'Home');
            return;
          }
          navigation.navigate('AddressForm', { ...formParams, address: existing ?? undefined });
          return;
        }
        navigation.navigate('AddressForm', formParams);
        return;
      }
      if (intent === 'address-book') {
        if (route.params?.returnToAddressForm && route.params.editingAddress) {
          navigation.popTo('AddressForm', { ...center, addressLabel, city, address: route.params.editingAddress }, { merge: true });
          return;
        }
        const selectedId = selectedSavedAddress?.id ?? route.params?.selectedAddressId;
        const addresses = selectedId ? await fetchAddresses() : [];
        if (!currentConfirmation()) return;
        const chosen = addresses.find(address => address.id === selectedId);
        // Re-confirming the saved address the person came from selects it.
        // Any other pin creates a new address, even beside a saved one:
        // neighbours and flats share pins, and silently switching to the old
        // entry delivered to the wrong house line and recipient.
        const existing = chosen ? matchSavedAddress([chosen], center) : null;
        if (existing) {
          await setDefaultAddress(existing.id);
          if (!currentConfirmation()) return;
          await setLocation({ latitude: existing.latitude!, longitude: existing.longitude!, addressLabel: existing.map_address || addressLabel, city, source: 'manual' });
          await queryClient.invalidateQueries({ queryKey: ['addresses', useAuthStore.getState().customerId] });
          const names = navigation.getState?.().routes.map(item => item.name) ?? [];
          const count = addressFlowReturnCount(names);
          if (count > 1) navigation.pop(count); else navigation.goBack();
          return;
        }
        // A real saved address, not the ambient "what area am I browsing"
        // location — AddressFormScreen collects the rest (name/phone/
        // landmark/label/instructions) and is the one that actually POSTs
        // it. Pushed, not reset — Checkout (further back in this same
        // stack) is where this flow needs to land afterward.
        if (route.params?.returnToAddressForm) navigation.popTo('AddressForm', { ...center, addressLabel, city }, { merge: true });
        else navigation.navigate('AddressForm', { ...center, addressLabel, city });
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
  // Place the pin only after fresh GPS, map readiness, and footer measurement agree.
  useEffect(() => {
    // onMapReady can precede the first rendered map and the address card's
    // layout. Camera commands issued then were lost on Android, leaving the
    // address at GPS but the map kilometres away until an explicit recenter.
    if (!liveFix || !followDot.current || !mapReady || !mapLoaded || !isFocused
      || cardHeight === 0 || mapAreaHeight <= bottomPadding) return;
    const placed = lastFollowCameraTarget.current;
    const paddingChanged = lastFollowPadding.current !== bottomPadding;
    const improves = placed
      ? placedAccuracy.current > SETTLED_ACCURACY_M && liveFix.accuracy <= placedAccuracy.current * BETTER_FIX_RATIO
        && distanceMeters(placed, liveFix) >= FOLLOW_MIN_MOVE_M
      : liveFix.accuracy <= LOCK_ACCURACY_M;
    // Follow genuine movement after the initial fix, without moving the camera
    // for stationary jitter or a deteriorating coarse reading.
    const moved = placed && liveFix.accuracy <= LOCK_ACCURACY_M
      && distanceMeters(placed, liveFix) >= Math.max(FOLLOW_MIN_MOVE_M, liveFix.accuracy * 0.5)
      && liveFix.timestamp - lastFollowMoveAt.current >= 1000;
    if (!improves && !moved && !(placed && paddingChanged)) return;
    const target = improves || moved || !placed ? { latitude: liveFix.latitude, longitude: liveFix.longitude } : placed;
    const accuracy = liveFix.accuracy;
    const frame = requestAnimationFrame(() => {
      if (!focused.current || !followDot.current) return;
      lastFollowMoveAt.current = Date.now();
      lastFollowCameraTarget.current = target;
      lastFollowPadding.current = bottomPadding;
      if (improves) placedAccuracy.current = accuracy;
      setLocated(true);
      setError(null);
      moveCameraTo(target, !placed);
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
        {/* Full-height map; search and address controls float over it. */}
        <View testID="map-area" className="flex-1 bg-[#F4F5F7]" onLayout={(e) => {
          setMapAreaHeight(e.nativeEvent.layout.height);
          setMapAreaWidth(e.nativeEvent.layout.width);
        }}>
        {mapAreaHeight > 0 && (Platform.OS !== 'android' || !startsAtDevice || hasSelectedPin
          || (liveFix && liveFix.accuracy <= LOCK_ACCURACY_M) || locateTimedOut || (permissionChecked && !hasLocationPermission)) && <MapView
          key={`map-${mapAttempt}`}
          ref={mapRef}
          style={{ width: '100%', height: mapAreaHeight, backgroundColor: '#F4F5F7' }}
          userInterfaceStyle="light"
          loadingEnabled
          loadingBackgroundColor="#F4F5F7"
          loadingIndicatorColor={Platform.OS === 'android' ? '#202027' : '#155DFC'}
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
          initialCamera={{ center: Platform.OS === 'android' && startsAtDevice && !hasSelectedPin && liveFix
            ? { latitude: liveFix.latitude, longitude: liveFix.longitude } : center,
            pitch: INITIAL_PITCH, heading: 0, zoom: INITIAL_ZOOM, altitude: INITIAL_ALTITUDE }}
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
          onPanDrag={() => { stopFollowing(); setSearchPin('off'); setPanning(true); }}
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
          {/* The house the pin rests on, outlined once the map settles. */}
          <BuildingOutline coordinate={center} visible={mapLoaded && !panning} />
          {liveFix && dotCoordinate ? (
            <LiveLocationHalo coordinate={dotCoordinate} accuracy={liveFix.accuracy} />
          ) : null}
        </MapView>}
        {!mapLoaded && <MapLoadingState key={`loading-${mapAttempt}`} onRetry={retryMap} />}
        {Platform.OS !== 'android' && mapLoaded && followingDevice && !located && !locateTimedOut && !(permissionChecked && !hasLocationPermission) && (
          <View testID="locating-cover" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#F4F5F7', alignItems: 'center', justifyContent: 'center', paddingBottom: bottomPadding }}>
            <LocationPulse active />
            <Text style={{ marginTop: 14, fontSize: 15, fontWeight: '600', color: '#202027' }}>{translateCopy('Finding your location…')}</Text>
          </View>
        )}

        {/* Subtle scrim over the whole map — pure decoration (masking, not a
            real map layer), keeps the pin/callout/sheet as the visual focus
            instead of competing with full-saturation map tiles underneath.
            Heavier toward the bottom, where the white sheet sits, so the
            map fades out right where it meets that sheet rather than
            cutting off abruptly. */}
        {Platform.OS !== 'android' && <LinearGradient
          pointerEvents="none"
          colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.16)']}
          locations={[0, 0.45, 1]}
          className="absolute inset-0"
        />}

        {/* The pin itself, anchored by its TIP (not its center) to the
            map's own visually-centered point — see this file's own
            bottomPadding/pinAnchorTop note above for why that's
            `pinAnchorTop`, not a flat `top: '50%'` (only correct when
            mapPadding is zero). marginTop shifts the box up by
            PIN_TIP_RATIO's own fraction of its height on top of that,
            same reasoning as before. */}
        {mapLoaded && <View
          testID={followingDevice && dotCoordinate ? "live-location-pin" : "manual-location-pin"}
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
          <DeliveryPinArtwork mapMarker />
        </View>}

        {mapLoaded && hasSelectedPin && pinAnchorTop - PIN_SIZE * PIN_TIP_RATIO - 72 > insets.top + 72 && <View testID="map-pin-callout" pointerEvents="none" style={{ position: 'absolute', bottom: mapAreaHeight - pinAnchorTop + PIN_SIZE * PIN_TIP_RATIO + 4, left: 20, right: 20, alignItems: 'center' }}>
          <View style={{ maxWidth: '100%', backgroundColor: coverage === 'unavailable' ? '#FDEAF0' : '#FFFFFF', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 }}>
            <Text style={{ fontSize: 14, color: coverage === 'unavailable' ? '#CF174C' : '#111111', textAlign: 'center' }}>
              {translateCopy(coverage === 'unavailable' ? 'Outside our service area :(' : coverage === 'available' ? (searchPin === 'off' ? (sendSelection ? sendSelection.field === 'pickup' ? 'Your pickup location' : 'Your drop-off location' : 'Your order will be delivered here') : searchPin === 'asked' ? 'Is the pin on your door? Drag the map to adjust, or tap Confirm again' : 'Drag the map to put the pin on your door') : coverage === 'error' ? 'Could not check delivery availability' : 'Checking delivery availability…')}
            </Text>
          </View>
          <View style={{ width: 0, height: 0, borderLeftWidth: 8, borderRightWidth: 8, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: coverage === 'unavailable' ? '#FDEAF0' : '#FFFFFF' }} />
        </View>}

        {mapLoaded && hasSelectedPin && <View pointerEvents="none" style={{ position: 'absolute', bottom: mapAreaHeight - pinAnchorTop + PIN_SIZE * PIN_TIP_RATIO + 4, left: 20, right: 20, alignItems: 'center' }}>
          <View style={{ maxWidth: '100%', backgroundColor: coverage === 'unavailable' ? '#FDEAF0' : '#FFFFFF', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 }}>
            <Text style={{ fontSize: 14, color: coverage === 'unavailable' ? '#CF174C' : '#111111', textAlign: 'center' }}>
              {translateCopy(coverage === 'unavailable' ? 'Outside our service area :(' : coverage === 'available' ? 'Your order will be delivered here' : coverage === 'error' ? 'Could not check delivery availability' : 'Checking delivery availability…')}
            </Text>
          </View>
          <View style={{ width: 0, height: 0, borderLeftWidth: 8, borderRightWidth: 8, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: coverage === 'unavailable' ? '#FDEAF0' : '#FFFFFF' }} />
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

        </View>

        <View testID="location-address-card"
          onLayout={event => { const height = Math.round(event.nativeEvent.layout.height); setCardHeight(previous => Math.abs(height - previous) > 1 ? height : previous); }}
          style={{ position: 'absolute', bottom: 0, left: 0, right: 0, gap: 12, backgroundColor: 'transparent' }}>
          <View style={{ alignItems: 'center' }} pointerEvents="box-none">
            <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Current location')} onPress={handleGoToCurrentLocation}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 28, backgroundColor: '#FFFFFF', paddingHorizontal: 18, paddingVertical: 12 }}>
              {Platform.OS === 'android' ? <CurrentLocationIcon /> : <IconlySend size={20} />}
              <Text className="text-[16px] font-semibold text-black">{translateCopy('Current location')}{liveFix && liveFix.accuracy > VAGUE_ACCURACY_M ? ` (±${Math.round(liveFix.accuracy)} m)` : ''}</Text>
            </Pressable>
          </View>
          <View style={{ backgroundColor: '#FFFFFF', paddingBottom: insets.bottom }}><MapDeliveryPanel coverage={coverage} title={shortName} address={resolving ? translateCopy('Finding the address for this pin…') : addressLabel}
            distance={distanceFromCurrent !== null && distanceFromCurrent > FAR_FROM_DEVICE_KM ? formatDistance(distanceFromCurrent) : undefined}
            disabled={resolving || !hasSelectedPin || coverage !== 'available' || checkingSavedAddresses || (savedAtPin.length > 0 && !selectedSavedAddress)} busy={confirming} addressFailed={addressFailed || (checkSavedAddresses && savedAddressesQuery.isError)} addressBook={isAddressBookIntent} selectionKind={sendSelection?.field}
            checkingSavedAddresses={checkingSavedAddresses}
            onConfirm={handleConfirm} onSearch={() => searchInputRef.current?.focus()}
            onSkip={canSkipOnboarding ? handleSkipOnboarding : undefined}
            onRetry={() => { if (checkSavedAddresses && savedAddressesQuery.isError) void savedAddressesQuery.refetch(); else if (addressFailed) queueAddress(selectedCenter.current, true); else void coverageQuery.refetch(); }} /></View>
        </View>
      </View>
    </DismissKeyboardView>
  );
}
