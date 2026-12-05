#!/usr/bin/env python3
"""Capture a repeatable browse pass on an unlocked Android development device.

Requires adb and agent-device. Starts with the customer app already open;
does not sign in, clear data, change the cart, or place orders. Screenshots
need visual review; passing selectors alone does not certify image rendering.
"""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import time


class DeviceBusyError(RuntimeError):
    pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--serial', required=True)
    parser.add_argument('--app', default='com.gloceries.customer.local')
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--session', help='Existing agent-device session bound to this phone')
    parser.add_argument('--agent-device', default=shutil.which('agent-device'))
    parser.add_argument('--adb', default=shutil.which('adb') or str(
        Path(os.environ.get('ANDROID_HOME', '~/Library/Android/sdk')).expanduser() / 'platform-tools/adb'))
    args = parser.parse_args()
    if not args.agent_device:
        parser.error('agent-device must be installed or supplied with --agent-device')
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / 'failure.png').unlink(missing_ok=True)
    captures = []
    completed = False

    def run(command):
        result = subprocess.run(command, capture_output=True, text=True, timeout=40)
        if result.returncode:
            raise RuntimeError(result.stderr[-1000:] or result.stdout[-1000:])
        return result.stdout

    def device(*command):
        ensure_foreground()
        session = ['--session', args.session] if args.session else []
        return run([args.agent_device, *command, '--platform', 'android', *session])

    def ensure_foreground():
        windows = run([args.adb, '-s', args.serial, 'shell', 'dumpsys', 'window'])
        focus = next((line for line in windows.splitlines() if 'mCurrentFocus=' in line), '')
        if args.app + '/' not in focus:
            raise DeviceBusyError('Another screen owns input; stopped without tapping or capturing it. Return to the customer app and rerun.')

    size = run([args.adb, '-s', args.serial, 'shell', 'wm', 'size'])
    dimensions = re.findall(r'(\d+)x(\d+)', size)
    if not dimensions:
        raise RuntimeError('Could not read Android display dimensions')
    width, height = map(int, dimensions[-1])

    def snapshot():
        return device('snapshot', '-i')

    def capture(name, store=False, restored=False):
        text = snapshot()
        device('screenshot', str(args.output / (name + '.png')))
        (args.output / (name + '.txt')).write_text(text)
        if store and any(('"' + label + '"') in text for label in ['Grocery', 'Fresh', 'Non Veg', 'Dairy']):
            raise RuntimeError('Store unexpectedly contains Home quick categories')
        if restored and not all(('"' + label + '"') in text for label in ['Gloceries', 'Udupi']):
            raise RuntimeError('Mode controls did not restore above search')
        captures.append(name)

    def select(label):
        device('press', 'label="' + label + '"')
        # A tap returning only confirms input delivery. Wait for the requested
        # selection to commit before judging its background or taking a photo.
        for _ in range(15):
            if any(('"' + label + '" [selected]') in line for line in snapshot().splitlines()):
                time.sleep(0.7)
                return
            time.sleep(0.3)
        raise RuntimeError('Selection did not settle: ' + label)

    def swipe(down=False):
        ensure_foreground()
        run([args.adb, '-s', args.serial, 'shell', 'input', 'swipe',
             str(round(width * 0.48)), str(round(height * (0.28 if down else 0.77))),
             str(round(width * 0.48)), str(round(height * (0.77 if down else 0.28))), '550'])

    def restore_top():
        for _ in range(8):
            text = snapshot()
            if all(('"' + label + '"') in text for label in ['Gloceries', 'Udupi']):
                return
            swipe(down=True)
        raise RuntimeError('Header controls did not return after scrolling to the top')

    def check_search(destination):
        device('press', 'label="Search products"')
        for _ in range(10):
            if any('[text-field] "Search products"' in line for line in snapshot().splitlines()):
                device('press', 'label="Go back"')
                # Wait for the native transition/IME to finish. A swipe sent
                # while the keyboard is dismissing can be consumed by the IME.
                for _ in range(15):
                    text = snapshot()
                    if '[button] "Search products"' in text and '[button] "Go back"' not in text and '[text-field] "Search products"' not in text and '[voicedictationbutton]' not in text:
                        time.sleep(0.5)
                        return
                    time.sleep(0.3)
                raise RuntimeError('Search did not return to ' + destination)
            time.sleep(0.3)
        raise RuntimeError('Pinned search did not open the search input')

    try:
        # The prior browse may have hidden its bottom navigation on scroll.
        restore_top()
        select('Store')
        restore_top()
        select('Gloceries')
        capture('01-store-gloceries', store=True, restored=True)
        select('Udupi')
        capture('02-store-udupi', store=True, restored=True)
        select('Gloceries')
        capture('03-store-gloceries-return', store=True, restored=True)
        swipe()
        capture('04-store-sticky', store=True)
        check_search('Store')
        restore_top()
        capture('05-store-restored', store=True, restored=True)
        select('Home')
        restore_top()
        capture('06-home')
        for label in ['Fresh', 'Grocery', 'Dairy', 'All']:
            select(label)
            capture('07-home-' + label.lower(), restored=True)
        swipe()
        capture('08-home-sticky')
        check_search('Home')
        restore_top()
        capture('09-home-restored', restored=True)
        completed = True
    except DeviceBusyError:
        raise
    except Exception:
        device('screenshot', str(args.output / 'failure.png'))
        raise
    finally:
        (args.output / 'report.json').write_text(json.dumps({'passed': completed, 'captures': captures}, indent=2))
    print(f'Passed browse navigation checks; {len(captures)} captures require visual review.')


if __name__ == '__main__':
    main()
