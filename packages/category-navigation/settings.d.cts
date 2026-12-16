export type NavigationKind='main'|'category'|'sidebar';
export const MAIN_HEADINGS:{id:string;name:string}[];
export function navigationKey(kind:NavigationKind,id:string,field:string):string;
export function navigationText(copy:Record<string,unknown>|undefined,kind:NavigationKind,id:string,field:string,fallback:string|null):string|null;
export function navigationVisible(copy:Record<string,unknown>|undefined,kind:NavigationKind,id:string,fallback?:boolean):boolean;
export function patchNavigation(copy:Record<string,unknown>,input:unknown):Record<string,unknown>;
export function isNavigationImageKey(value:string):boolean;
