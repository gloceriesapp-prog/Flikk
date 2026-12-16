// Address sheets sit above the current screen; do not switch off its shared
// Home header/navigation while their transparent route is focused.
export function addressSheetUnderlayIndex(routes:readonly {name:string}[],index:number):number {
 while(index>0&&['SelectLocation','AddressForm'].includes(routes[index].name))index--;
 return index;
}
