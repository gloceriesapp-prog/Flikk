// Both entry points place the selector below the status bar/notch, with enough
// bottom clearance for small screens and landscape. Short content sizes the
// card naturally; longer lists scroll inside the maximum height.
export function locationPanelLayout(height: number, topInset: number, bottomInset: number, keyboardTop?: number) {
  const marginTop = Math.max(12, topInset + 8);
  const keyboardVisible = keyboardTop !== undefined;
  const bottom = keyboardVisible ? Math.min(height, Math.max(0, keyboardTop)) : height;
  const clearance = keyboardVisible ? 4 : Math.max(12, bottomInset);
  const available = Math.max(0, bottom - marginTop - clearance);
  // Fill the available typing area so a percentage cap cannot leave a large
  // empty strip between the panel and keyboard, even with short results.
  return keyboardVisible
    ? { marginTop, height: available, maxHeight: available }
    : { marginTop, maxHeight: Math.min(height * 0.65, available) };
}

// Android reference: an edge-to-edge bottom sheet, with a stable top while the
// keyboard takes over its lower portion. The close button lives above the sheet.
export function androidLocationPanelLayout(screenHeight: number, windowHeight: number, topInset: number, bottomInset: number, keyboardTop?: number) {
  const marginTop = Math.max(topInset + 72, Math.round(screenHeight * 0.165));
  const bottom = keyboardTop === undefined
    ? windowHeight - bottomInset
    : Math.min(windowHeight, keyboardTop);
  const height = Math.max(0, bottom - marginTop);
  return { marginTop, height, maxHeight: height };
}
