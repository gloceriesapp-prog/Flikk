'use client';
import { useEffect, useRef, useState, type FormEvent, useSyncExternalStore } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import LocationModal from '@/components/location/LocationModal';
import { AppBanner } from '@/components/download/AppBanner';
import { SITE } from '@/lib/seo/config';
import { checkServiceability } from '@/lib/serviceability';
import { commerceApi } from '../api';
import { useWebCart } from '../CommerceProvider';
import { openCartDrawer } from '../cart/openCartDrawer';
import { useWebSession } from '../auth/WebSessionProvider';
import { LoginDialog } from './LoginDialog';
import { CategoryMenu } from './CategoryMenu';
import { AccountIcon, ArrowLeftIcon, CartIcon, ChevronDownIcon as ChevronIcon, ChevronRightIcon, PinIcon, SearchIcon } from '@/components/icons/iconly';
import './header.css';
// Rotating search hint, like "Search for "milk"". Pauses while typing.
const SEARCH_HINTS = ['milk', 'fresh fish', 'onion', 'curd', 'atta', 'coconut oil', 'eggs', 'tea powder'];
const HINT_MS = 2500;
// The location popup opens once each time the website is opened, on shop pages
// only (not legal or partner pages). Moving between pages does not repeat it.
const SHOP_PAGES = /^\/($|shop$|categories$|product\/)/;
let promptedThisVisit = false;
interface Pin {
  lat: number;
  lng: number;
}
function subscribeScroll(onChange: () => void) {
  window.addEventListener('scroll', onChange, { passive: true });
  return () => window.removeEventListener('scroll', onChange);
}

export function CommerceHeader({ promptLocation = true }: { promptLocation?: boolean }) {
  const pathname = usePathname(),
    router = useRouter(),
    cart = useWebCart(),
    session = useWebSession();
  const isSubpage = pathname !== '/';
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
  useEffect(() => {
    if (!promptLocation || promptedThisVisit || !SHOP_PAGES.test(window.location.pathname)) return;
    promptedThisVisit = true;
    try {
      const stored = JSON.parse(localStorage.getItem('gloceries_user_coords') ?? 'null');
      if (stored && Number.isFinite(stored.lat) && Number.isFinite(stored.lng)) return;
    } catch {
      /* No valid saved location — prompt below. */
    }
    const id = setTimeout(() => setPicker(true), 0);
    return () => clearTimeout(id);
  }, [promptLocation]);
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
            <strong>anyday.</strong>
            <small>{eta ? `${eta} mins delivery` : location}</small>
          </div>
          <button type="button" aria-label="Search" onClick={focusSearch}>
            <SearchIcon />
          </button>
        </div>
      )}
      <header className="gl-commerce-header">
        <div className={`gl-commerce-header-row ${isSubpage ? 'is-subpage' : ''}`}>
          {isSubpage && (
            <button type="button" className="gl-header-back" aria-label="Go back" onClick={() => router.back()}>
              <ArrowLeftIcon size={22} />
            </button>
          )}
          <Link href="/" aria-label="anyday. home" className="gl-header-brand">
            <Image src={SITE.logoPath} alt="" width={44} height={44} priority />
            <span>anyday.</span>
          </Link>
          <div className="gl-header-left">
          <div className="gl-location-wrap">
          <button
            className={`gl-header-location ${pin ? '' : 'empty'}`}
            type="button"
            onClick={() => setPicker((v) => !v)}
            aria-label={`Delivery location: ${location}. Change location`}
            aria-expanded={picker}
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
                {eta ? `Delivering in ${eta} minutes` : serviceable === false ? 'Currently unavailable' : deliveryTitle}
              </span>
              <span className="narrow">
                {!pin
                  ? 'Add your location'
                  : serviceable === false
                    ? 'Currently unavailable'
                    : eta
                      ? `Delivering in ${eta} minutes`
                      : 'Delivery available'}
              </span>
            </strong>
            <span>
              <span>{pin ? location : 'Select Location'}</span>
              <ChevronIcon />
            </span>
          </button>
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
          </div>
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
          </div>
          <div className="gl-header-actions">
          {isSubpage && (
            <Link href="/shop?search=1" className="gl-header-subsearch" aria-label="Search products">
              <SearchIcon size={22} />
            </Link>
          )}
          <div className="gl-header-account" ref={accountRef}>
            <button
              ref={accountButton}
              className={`gl-header-account-button ${session.account && !session.profile ? 'signed-in' : ''}`}
              disabled={session.loading}
              type="button"
              aria-label={session.account && !session.profile ? 'My account' : 'Login'}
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
                  <span>Login/Signup</span>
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
                <Link role="menuitem" href="/cart" onClick={() => setMenu(false)}>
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
          <CategoryMenu />
          <div className="gl-header-cart-wrap">
            <Link
              href="/cart"
              onClick={openCartDrawer}
              className={`gl-header-cart ${count > 0 ? 'has-items' : ''}`}
              aria-label={
                count > 0 ? `My Cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'My Cart, empty'
              }
            >
              <CartIcon />
              <span>Cart</span>
              {count > 0 && <span className="gl-header-cart-badge">{count}</span>}
            </Link>
          </div>
          </div>
        </div>
      </header>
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
