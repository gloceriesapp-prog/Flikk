import { freshBentoDestination } from '../src/screens/home/today-grid/fresh-only/freshBentoDestination';
import type { RemoteHomeTab } from '../src/screens/home/data/useHomeTabs';
import { createSection, type HomeContentRecord } from '../src/screens/home/content/contracts';
const tabs = [
 {id:'fresh-live', name:'Produce', contentKey:'fresh'},
 {id:'meat-live', name:'Protein', contentKey:'meat'},
] as RemoteHomeTab[];
const records = [{tabKey:'meat', content:{enabled:true,sections:[createSection('products','catch-live',"Today's Catch")]}}] as HomeContentRecord[];
it('opens the existing Fresh and Meat pages using managed identity', () => {
 expect(freshBentoDestination('fruits-vegetables',tabs,records)).toEqual({screen:'HomeCategory',params:{tabId:'fresh-live'}});
 expect(freshBentoDestination('fish-meat',tabs,records)).toEqual({screen:'HomeCategory',params:{tabId:'meat-live'}});
});
it('opens the configured Fish page or the existing live catch collection', () => {
 expect(freshBentoDestination('todays-catch',[...tabs,{id:'fish-live',name:'Fish'} as RemoteHomeTab],records)).toEqual({screen:'HomeCategory',params:{tabId:'fish-live'}});
 expect(freshBentoDestination('todays-catch',tabs,records)).toEqual({screen:'HomeContentCollection',params:{tabKey:'meat',sectionId:'catch-live'}});
});
it('does not route to an unrelated or disabled collection', () => {
 expect(freshBentoDestination('todays-catch',tabs,[])).toBeUndefined();
 expect(freshBentoDestination('fruits-vegetables',[],records)).toBeUndefined();
});
