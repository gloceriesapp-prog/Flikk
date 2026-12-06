import { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { ContentText } from '../src/features/language/content/ContentText';
import { useLanguageStore } from '../src/features/language/store';
import { translateCopy,translateUI } from '../src/features/language/translate';
import { sourceKey } from '../../../packages/localization/engine.cjs';
import { configureContentTranslations,contentText,requestContent,subscribeContent } from '../src/features/language/content/cache';
beforeEach(()=>{jest.useFakeTimers();useLanguageStore.setState({locale:'en',chosen:false,revision:0,dirty:false,pendingOwner:null});});
afterEach(()=>{jest.useRealTimers();});
it('offers only English and Kannada and ignores a late account preference',()=>{
 useLanguageStore.getState().select('kn','a');expect(useLanguageStore.getState().locale).toBe('kn');
 useLanguageStore.getState().acceptRemote('en',0,'a');expect(useLanguageStore.getState().locale).toBe('kn');
 useLanguageStore.getState().select('hi','a');expect(useLanguageStore.getState().locale).toBe('en');
 useLanguageStore.getState().select('tcy','a');expect(useLanguageStore.getState().locale).toBe('kn');
 useLanguageStore.getState().markSynced(1);expect(useLanguageStore.getState().dirty).toBe(true);
});
it('keeps all app copy in English in Kannada mode; only product titles change',()=>{
 useLanguageStore.getState().select('kn');const key=sourceKey('Cart')!;
 expect(translateCopy('Cart')).toBe('Cart');expect(translateUI(key,{},'Changed by admin')).toBe('Changed by admin');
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
 expect(catalogueTargets({pages:[{products:[product,product]}]})).toEqual([{entity:'product',entityId:'p1'}]);
 expect(catalogueTargets({pages:[{products:Array.from({length:2000},(_,i)=>({...product,id:`p${i}`}))}]}).length).toBeLessThanOrEqual(600);
});
it('product titles render in Kannada at the caller font size; other fields stay English',async()=>{
 const fetcher=jest.fn(async(_l,targets)=>targets.map((t:{entity:string;entityId:string})=>({...t,source:{name:'Tomato',description:'Fresh'},text:{name:'ಟೊಮೇಟೊ',description:'ತಾಜಾ'},revision:1})));
 const cleanup=configureContentTranslations(fetcher);useLanguageStore.getState().select('kn');
 requestContent('kn',[{entity:'product',entityId:'tom'}]);await jest.advanceTimersByTimeAsync(30);
 const style={fontSize:16,lineHeight:21};
 const view=await render(<><ContentText entity="product" entityId="tom" field="name" source="Tomato" style={style}/><ContentText entity="product" entityId="tom" field="description" source="Fresh" style={style}/></>);
 const title=StyleSheet.flatten(view.getByText('ಟೊಮೇಟೊ').props.style);
 expect(title.fontSize).toBe(16);expect(title.lineHeight).toBe(21);expect(title.fontFamily).toMatch(/^NotoKannada-/);
 expect(StyleSheet.flatten(view.getByText('Fresh').props.style).fontFamily).toBeUndefined();
 cleanup();
});
