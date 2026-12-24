'use client';
import { useEffect, useRef, useState, type FormEvent, useSyncExternalStore } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import LocationModal from '@/components/location/LocationModal';
import { AppBanner } from '@/components/download/AppBanner';
import { SITE } from '@/lib/seo/config';
import { checkServiceability } from '@/lib/serviceability';
import { commerceApi } from '../api';
import { useWebCart } from '../CommerceProvider';
import { useWebSession } from '../auth/WebSessionProvider';
import { LoginDialog } from './LoginDialog';
import { AccountIcon, CartIcon, ChevronDownIcon as ChevronIcon, ChevronRightIcon, FlashIcon, PinIcon, SearchIcon } from '@/components/icons/iconly';
import './header.css';
// Rotating search hint, like "Search for "milk"". Pauses while typing.
const SEARCH_HINTS = ['milk', 'fresh fish', 'onion', 'curd', 'atta', 'coconut oil', 'eggs', 'tea powder'];
const HINT_MS = 2500;
interface Pin {
  lat: number;
  lng: number;
}
function subscribeScroll(onChange: () => void) {
  window.addEventListener('scroll', onChange, { passive: true });
  return () => window.removeEventListener('scroll', onChange);
}

export function CommerceHeader({ promptLocation = true }: { promptLocation?: boolean }) {
  const router = useRouter(),
    cart = useWebCart(),
    session = useWebSession();
  const [location, setLocation] = useState('To see items in your area'),
    [pin, setPin] = useState<Pin | null>(null),
    [picker, setPicker] = useState(false),
    [serviceable, setServiceable] = useState<boolean | null>(null),
    [minutes, setMinutes] = useState<number | null>(null),
    [search, setSearch] = useState(''),
    [login, setLogin] = useState(false),
    [menu, setMenu] = useState(false),
    [signingOut, setSigningOut] = useState(false),
    [accountError, setAccountError] = useState(''),
    [hint, setHint] = useState(0);
  useEffect(() => {
    if (search) return;
    const id = setInterval(() => setHint((i) => (i + 1) % SEARCH_HINTS.length), HINT_MS);
    return () => clearInterval(id);
  }, [search]);
  const searchInput = useRef<HTMLInputElement>(null);
  const accountRef = useRef<HTMLDivElement>(null),
    accountButton = useRef<HTMLButtonElement>(null);
  // Page sections (e.g. the home "set your location" prompt) open the same picker.
  useEffect(() => {
    const open = () => setPicker(true);
    window.addEventListener('gloceries:open-location', open);
    return () => window.removeEventListener('gloceries:open-location', open);
  }, []);
  useEffect(() => {
    const restore = () => {
      try {
        const stored = JSON.parse(localStorage.getItem('gloceries_user_coords') ?? 'null');
        if (
          stored &&
          Number.isFinite(stored.lat) &&
          Number.isFinite(stored.lng) &&
          Math.abs(stored.lat) <= 90 &&
          Math.abs(stored.lng) <= 180
        ) {
          setPin((current) =>
            current?.lat === stored.lat && current?.lng === stored.lng ? current : stored,
          );
          setLocation(localStorage.getItem('gloceries_user_location') || 'Your delivery location');
        } else {
          setPin(null);
          setLocation('To see items in your area');
        }
      } catch {
        setPin(null);
      }
    };
    restore();
    window.addEventListener('gloceries:location-changed', restore);
    const sync = (event: StorageEvent) => {
      if (event.key === 'gloceries_user_coords' || event.key === 'gloceries_user_location')
        restore();
    };
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('gloceries:location-changed', restore);
      window.removeEventListener('storage', sync);
    };
  }, []);
  useEffect(() => {
    if (!pin) return;
    let active = true;
    checkServiceability(pin.lat, pin.lng).then((result) => {
      if (active) setServiceable(result?.serviceable ?? null);
    });
    return () => {
      active = false;
    };
  }, [pin]);
  useEffect(() => {
    const controller = new AbortController();
    commerceApi<{ estimatedDeliveryMinutes: number }>('/delivery-settings', {
      signal: controller.signal,
    })
      .then((data) => {
        if (Number.isFinite(data.estimatedDeliveryMinutes) && data.estimatedDeliveryMinutes > 0)
          setMinutes(Math.round(data.estimatedDeliveryMinutes));
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!menu) return;
    const outside = (event: PointerEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setMenu(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenu(false);
        accountButton.current?.focus();
      } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        const items = Array.from(
          accountRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ??
            [],
        );
        if (!items.length) return;
        event.preventDefault();
        const current = items.indexOf(document.activeElement as HTMLElement);
        const next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? items.length - 1
              : event.key === 'ArrowDown'
                ? (current + 1) % items.length
                : current <= 0
                  ? items.length - 1
                  : current - 1;
        items[next]?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [menu]);
  const count = cart.lines.reduce((sum, line) => sum + line.quantity, 0);
  const deliveryTitle = !pin
    ? 'Add your location'
    : serviceable === false
      ? 'Outside delivery area'
      : serviceable === true && minutes
        ? `Delivery in about ${minutes} minutes`
        : serviceable === true
          ? 'Delivery available'
          : 'Check delivery location';
  const compact = useSyncExternalStore(
    subscribeScroll,
    () => window.scrollY > 120,
    () => false,
  );
  const eta = pin && serviceable && minutes ? minutes : null;
  function focusSearch() {
    window.scrollTo({ top: 0 });
    searchInput.current?.focus({ preventScroll: true });
  }
  function find(event: FormEvent) {
    event.preventDefault();
    const query = search.trim();
    router.push(query ? `/shop?q=${encodeURIComponent(query)}` : '/shop');
  }
  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    setAccountError('');
    try {
      await session.signOut();
      setMenu(false);
    } catch {
      setAccountError('Could not sign out. Please try again.');
    } finally {
      setSigningOut(false);
    }
  }
  return (
    <>
      <AppBanner />
      {compact && (
        <div className="gl-header-compact">
          <div>
            <strong>Gloceries</strong>
            <small>{eta ? `${eta} mins delivery` : location}</small>
          </div>
          <button type="button" aria-label="Search" onClick={focusSearch}>
            <SearchIcon />
          </button>
        </div>
      )}
      <header className="gl-commerce-header">
        <div className="gl-commerce-header-row">
          <Link href="/" aria-label="Gloceries home" className="gl-header-brand">
            <Image src={SITE.logoPath} alt="" width={44} height={44} priority />
            <span>Gloceries</span>
          </Link>
          <button
            className={`gl-header-location ${pin ? '' : 'empty'}`}
            type="button"
            onClick={() => setPicker(true)}
            aria-label={`Delivery location: ${location}. Change location`}
            title={
              pin
                ? 'Estimated delivery time varies by store and order.'
                : 'Choose your delivery location'
            }
          >
            <span className="gl-header-eta" aria-hidden="true">
              {eta ? (
                <>
                  <b>{eta}</b>MINS
                </>
              ) : (
                <PinIcon />
              )}
            </span>
            <strong>
              <span className="wide">
                {!pin && <PinIcon />}
                {eta ? (
                  <>
                    <FlashIcon size={16} /> {eta} mins delivery to
                  </>
                ) : (
                  deliveryTitle
                )}
              </span>
              <span className="narrow">
                {!pin
                  ? 'Add your location'
                  : serviceable === false
                    ? 'Outside delivery area'
                    : 'Delivery to'}
              </span>
            </strong>
            <span>
              <span>{location}</span>
              <ChevronIcon />
            </span>
          </button>
          <form className="gl-header-search" role="search" onSubmit={find}>
            <input
              ref={searchInput}
              type="search"
              aria-label="Search groceries"
              placeholder={`Search for "${SEARCH_HINTS[hint]}"`}
              autoComplete="off"
              maxLength={100}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <button type="submit" aria-label="Search products">
              <SearchIcon />
            </button>
          </form>
          <div className="gl-header-account" ref={accountRef}>
            <button
              ref={accountButton}
              className={`gl-header-account-button ${session.account && !session.profile ? 'signed-in' : ''}`}
              disabled={session.loading}
              type="button"
              aria-label={session.account && !session.profile ? 'My account' : 'Sign in'}
              aria-haspopup={session.account && !session.profile ? 'menu' : 'dialog'}
              aria-expanded={session.account && !session.profile ? menu : login}
              onClick={() => {
                setAccountError('');
                if (session.account && !session.profile) setMenu((value) => !value);
                else setLogin(true);
              }}
            >
              {session.account && !session.profile ? (
                <>
                  <AccountIcon />
                  <span className="gl-account-label">
                    My Account
                  </span>
                  <ChevronIcon />
                </>
              ) : (
                <>
                  <AccountIcon />
                  <span>Sign in</span>
                </>
              )}
            </button>
            {menu && (
              <div className="gl-header-account-menu" role="menu" aria-label="My account">
                <div>
                  <strong>{session.account?.name || 'Your account'}</strong>
                  <small>Mobile ending {session.account?.phone.slice(-4)}</small>
                </div>
                <Link role="menuitem" href="/orders" onClick={() => setMenu(false)}>
                  My orders <span><ChevronRightIcon size={16} /></span>
                </Link>
                <Link role="menuitem" href="/checkout" onClick={() => setMenu(false)}>
                  My cart <span><ChevronRightIcon size={16} /></span>
                </Link>
                <Link role="menuitem" href="/contact" onClick={() => setMenu(false)}>
                  Help & support <span><ChevronRightIcon size={16} /></span>
                </Link>
                <button role="menuitem" type="button" disabled={signingOut} onClick={logout}>
                  {signingOut ? 'Signing out…' : 'Sign out'}
                </button>
                {accountError && <p role="alert">{accountError}</p>}
              </div>
            )}
          </div>
          <Link
            href="/checkout"
            className={`gl-header-cart ${count > 0 ? 'has-items' : ''}`}
            aria-label={
              count > 0 ? `My Cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'My Cart, empty'
            }
          >
            <CartIcon />
            <span>
              <strong>My Cart</strong>
              {count > 0 && (
                <small>
                  {count} {count === 1 ? 'item' : 'items'}
                </small>
              )}
            </span>
            {count > 0 && <span className="gl-header-cart-badge">{count}</span>}
          </Link>
        </div>
      </header>
      <LocationModal
        isOpen={picker}
        onClose={() => setPicker(false)}
        currentLocation={location}
        isFirstVisit={false}
        onSelectLocation={(label, coords) => {
          if (!coords) return;
          localStorage.setItem('gloceries_user_location', label);
          localStorage.setItem('gloceries_user_coords', JSON.stringify(coords));
          setLocation(label);
          setPin(coords);
          setServiceable(null);
          window.dispatchEvent(new Event('gloceries:location-changed'));
        }}
      />
      {login && (
        <LoginDialog
          onClose={() => {
            setLogin(false);
            accountButton.current?.focus();
          }}
        />
      )}
      {promptLocation && session.error && (
        <div className="gl-header-session-note" role="status">
          {session.error} <button onClick={() => void session.reload()}>Retry</button>
        </div>
      )}
    </>
  );
}
