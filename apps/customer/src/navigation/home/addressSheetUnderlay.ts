// Address sheets sit above the current screen; do not switch off its shared
// Home header/navigation while their transparent route is focused.
export function addressSheetUnderlayIndex(routes:readonly {name:string}[],index:number):number {
 while(index>0&&['SelectLocation','AddressForm'].includes(routes[index].name))index--;
 return index;
}

// Header ownership follows the visible underlay, rather than native focus:
// a transparent address sheet must not replace that screen's header theme.
export function addressUnderlayOwnsHeader(routes: readonly { name: string; key: string }[], index: number, routeKey: string): boolean {
 return routes[addressSheetUnderlayIndex(routes,index)]?.key===routeKey;
}

// Full-screen map routes hide Home's chrome, but their opening/closing
// transition must retain the exact theme of the Home instance beneath them.
export function locationFlowOwnsHomeTheme(routes: readonly { name: string; key: string }[], index: number, routeKey: string): boolean {
 while(index>0&&['SelectLocation','LocationSearch','AddressForm'].includes(routes[index].name))index--;
 return routes[index]?.key===routeKey;
}
