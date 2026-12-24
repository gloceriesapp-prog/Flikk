import type {NavigationKind} from '../../../../../packages/category-navigation/settings.cjs';
export interface EditorItem {id:string;name:string;defaultName:string;imageUrl:string|null;customImageUrl:string|null;showOnHome:boolean;productCount:number}
export interface EditorCategory extends EditorItem {groups:EditorItem[]}
export interface EditorMain extends EditorItem {categories:EditorCategory[]}
export interface CatalogueNavigation {revision:string|null;sections:EditorMain[]}
export interface NavigationChange {kind:NavigationKind;id:string;name?:string;imageUrl?:string|null;showOnHome?:boolean}
