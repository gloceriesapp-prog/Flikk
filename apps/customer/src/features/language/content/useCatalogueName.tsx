// Catalogue names (stores, home tabs): the admin's published Kannada name
// first, then bundled UI copy for built-in names ("All", "Fresh"), then the
// English name. Product titles and categories use useContentText directly.
import { useContentText } from './ContentText';
import { translateCopy } from '../translate';

export function useCatalogueName(entity: 'store' | 'home_tab', id: string, name: string): string {
  const translated = useContentText(entity, id, 'name', name);
  return translated === name ? translateCopy(name) : translated;
}

// Drop-in text node for an existing <Text>: <Text style=…><CatalogueName … /></Text>.
export function CatalogueName({ entity, id, name }: { entity: 'store' | 'home_tab'; id: string; name: string }) {
  return useCatalogueName(entity, id, name);
}
