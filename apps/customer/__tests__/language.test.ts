import { useLanguageStore } from '../src/features/language/store';
import { translateCopy,translateUI,installUiTranslations } from '../src/features/language/translate';
import { sourceKey } from '../../../packages/localization/engine.cjs';
import { configureContentTranslations,contentText,requestContent,subscribeContent } from '../src/features/language/content/cache';
beforeEach(()=>{jest.useFakeTimers();useLanguageStore.setState({locale:'en',chosen:false,revision:0,dirty:false,pendingOwner:null});});
afterEach(()=>{jest.useRealTimers();});
it('switches synchronously and ignores a late account preference',()=>{
 useLanguageStore.getState().select('kn','a');expect(translateCopy('Cart')).toBe('ಕಾರ್ಟ್');
 useLanguageStore.getState().acceptRemote('hi',0,'a');expect(useLanguageStore.getState().locale).toBe('kn');
 // The customer app is English/Kannada only: a Hindi choice reads as English.
 useLanguageStore.getState().select('hi','a');expect(useLanguageStore.getState().locale).toBe('en');expect(translateCopy('Cart')).toBe('Cart');
 useLanguageStore.getState().markSynced(1);expect(useLanguageStore.getState().dirty).toBe(true);
});
it('keeps admin text and missing translations, and applies only source-matched overrides',()=>{
 useLanguageStore.getState().select('kn');const key=sourceKey('Cart')!;
 expect(translateUI(key,{},'Changed by admin')).toBe('Changed by admin');
 installUiTranslations('kn',{[key]:{source:'Changed by admin',text:'ಹೊಸ ಪಠ್ಯ'}});expect(translateUI(key,{},'Changed by admin')).toBe('ಹೊಸ ಪಠ್ಯ');
 expect(translateCopy('A customer name not in UI copy')).toBe('A customer name not in UI copy');
});
it('batches hundreds of visible product requests, deduplicates, caches and falls back for changed sources',async()=>{
 const fetcher=jest.fn(async(_locale,targets)=>targets.map((t:{entity:string;entityId:string})=>({...t,source:{name:'Fish'},text:{name:'ಮೀನು'},revision:1})));
 const cleanup=configureContentTranslations(fetcher);const notify=jest.fn();const unsubscribe=subscribeContent('kn','product','batch-1',notify);
 for(let i=0;i<215;i++)requestContent('kn',[{entity:'product',entityId:`batch-${i}`}]);requestContent('kn',[{entity:'product',entityId:'batch-1'}]);
 await jest.advanceTimersByTimeAsync(30);expect(fetcher).toHaveBeenCalledTimes(3);expect(fetcher.mock.calls.map(c=>c[1].length)).toEqual([100,100,15]);
 expect(contentText('kn','product','batch-1','name','Fish')).toBe('ಮೀನು');expect(contentText('kn','product','batch-1','name','Changed fish')).toBe('Changed fish');expect(contentText('en','product','batch-1','name','Fish')).toBe('Fish');expect(notify).toHaveBeenCalledTimes(1);
 requestContent('kn',[{entity:'product',entityId:'batch-1'}]);await jest.advanceTimersByTimeAsync(30);expect(fetcher).toHaveBeenCalledTimes(3);unsubscribe();cleanup();
});
it('prefetches cached catalogue pages with bounded traversal and stable product IDs',()=>{
 const {catalogueTargets}=jest.requireActual('../src/features/language/content/cataloguePrefetch');
 const product={id:'p1',name:'Fish',price:42,storeId:'store',options:[{id:'flavour-1'}]};
 expect(catalogueTargets({pages:[{products:[product,product]}]})).toEqual([{entity:'product',entityId:'p1'},{entity:'product_option',entityId:'flavour-1'}]);
 expect(catalogueTargets({pages:[{products:Array.from({length:2000},(_,i)=>({...product,id:`p${i}`}))}]}).length).toBeLessThanOrEqual(600);
});
