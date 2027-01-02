// Iconly Pro, Light style (regular), 24×24, 1.5 stroke. `currentColor` replaces
// the source #000 so CSS tints them; size comes from props or the parent's CSS.
// Plus and Minus drop the source's square frame: our buttons already draw one.
import type { ReactNode, SVGProps } from 'react';

type Props = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size, children, ...rest }: Props & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function SearchIcon(props: Props) {
  return (
    <Icon {...props}>
      <circle cx="11.767" cy="11.767" r="8.989" />
      <path d="M18.018 18.485 21.542 22" />
    </Icon>
  );
}

export function CartIcon(props: Props) {
  return (
    <Icon {...props}>
      <g transform="translate(2 2.5)">
        <path d="M.75.75 2.83 1.11l.963 11.473c.077.937.86 1.656 1.8 1.653h10.909c.897.002 1.658-.658 1.785-1.546l.949-6.558c.106-.733-.403-1.413-1.135-1.519-.064-.009-14.937-.014-14.937-.014M12.125 8.295h2.773" />
        <circle cx="5.154" cy="18.247" r=".544" fill="currentColor" />
        <circle cx="16.435" cy="18.247" r=".544" fill="currentColor" />
      </g>
    </Icon>
  );
}

export function AccountIcon(props: Props) {
  return (
    <Icon {...props}>
      <g transform="translate(4.814 2.814)">
        <path d="M7.17 12.532c-3.867 0-7.17.584-7.17 2.926s3.282 2.948 7.17 2.948c3.868 0 7.17-.586 7.17-2.927s-3.281-2.947-7.17-2.947ZM7.17 9.191a4.595 4.595 0 1 0 0-9.191 4.595 4.595 0 0 0-.032 9.191h.032Z" />
      </g>
    </Icon>
  );
}

export function PinIcon(props: Props) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="10.5" r="2.5" />
      <path d="M12 21c-1.2 0-7.5-5.102-7.5-10.437C4.5 6.387 7.857 3 12 3s7.5 3.387 7.5 7.563C19.5 15.898 13.198 21 12 21Z" />
    </Icon>
  );
}

export function ChevronDownIcon(props: Props) {
  return (
    <Icon {...props}>
      <path d="m19 8.5-7 7-7-7" />
    </Icon>
  );
}

export function ChevronLeftIcon(props: Props) {
  return (
    <Icon {...props}>
      <path d="m15.5 19-7-7 7-7" />
    </Icon>
  );
}
export function ArrowLeftIcon(props: Props) {
  return (
    <Icon {...props}>
      <path d="M4.25 12h15.5" />
      <path d="M10.3 6 4.25 12l6.05 6" />
    </Icon>
  );
}

export function ChevronRightIcon(props: Props) {
  return (
    <Icon {...props}>
      <path d="m8.5 5 7 7-7 7" />
    </Icon>
  );
}

export function PlusIcon(props: Props) {
  return (
    <Icon {...props}>
      <path d="M12 8.327v7.327M15.667 11.99H8.333" />
    </Icon>
  );
}

export function MinusIcon(props: Props) {
  return (
    <Icon {...props}>
      <path d="M15.301 11.992h-6.6" />
    </Icon>
  );
}

export function TruckIcon(props: Props) {
  return (
    <Icon {...props}>
      <circle cx="16.197" cy="17.182" r="1.917" />
      <circle cx="7.053" cy="17.182" r="1.917" />
      <path d="M16.197 15.266V6.98a2.08 2.08 0 0 0-2.079-2.079h-9.07C3.917 4.901 3 5.817 3 6.949v8.155a2.08 2.08 0 0 0 2.079 2.079M18.113 17.182h.808A2.08 2.08 0 0 0 21 15.104V11.66c0-.936-.553-1.784-1.409-2.162l-3.394-1.497M18.598 12.411h2.401M8.969 17.183h5.312" />
    </Icon>
  );
}

export function WalletIcon(props: Props) {
  return (
    <Icon {...props}>
      <g transform="translate(2.5 3)">
        <path d="M19.139 11.396H15.09a2.691 2.691 0 1 1 0-5.383h4.049M15.549 8.643h-.312" />
        <path d="M5.248 0h8.643a5.248 5.248 0 0 1 5.248 5.248v7.177a5.248 5.248 0 0 1-5.248 5.247H5.248A5.248 5.248 0 0 1 0 12.425V5.248A5.248 5.248 0 0 1 5.248 0ZM4.536 4.538h5.399" />
      </g>
    </Icon>
  );
}

export function FlashIcon(props: Props) {
  return (
    <Icon {...props}>
      <path d="m11.986 15.899 2.123-3.899H9.889l2.121-3.902" />
      <circle cx="12" cy="12" r="9" />
    </Icon>
  );
}

export function BagIcon(props: Props) {
  return (
    <Icon {...props}>
      <g transform="translate(3 2.5)">
        <path d="M12.773 6.805V3.773A3.77 3.77 0 0 0 9.001 0a3.773 3.773 0 0 0-3.79 3.756v3.049" />
        <path d="M13.742 18.5H4.258C1.906 18.5 0 16.595 0 14.245V8.729c0-2.35 1.906-4.255 4.258-4.255h9.484c2.352 0 4.258 1.905 4.258 4.255v5.516c0 2.35-1.906 4.255-4.258 4.255Z" />
      </g>
    </Icon>
  );
}

// Not from the Iconly set: a plain cross drawn with the same stroke.
export function CloseIcon(props: Props) {
  return (
    <Icon {...props}>
      <path d="m7 7 10 10M17 7 7 17" />
    </Icon>
  );
}
