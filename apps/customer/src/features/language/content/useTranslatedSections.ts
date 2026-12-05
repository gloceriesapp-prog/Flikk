import { useEffect,useMemo,useSyncExternalStore } from 'react';
import type { HomeSectionConfig } from '../../../screens/home/useHomeSections';
import { useLocale } from '../store';
import { contentRevision,contentText,requestContent,subscribeContent } from './cache';
export function useTranslatedSections(rows:HomeSectionConfig[]|undefined){
 const locale=useLocale();
 const version=useSyncExternalStore(listener=>{const stop=(rows??[]).map(row=>subscribeContent(locale,'section',row.key,listener));return()=>stop.forEach(fn=>fn());},()=>(rows??[]).map(row=>contentRevision(locale,'section',row.key)).join(','),()=>'');
 useEffect(()=>requestContent(locale,(rows??[]).map(row=>({entity:'section',entityId:row.key}))),[locale,rows]);
 return useMemo(()=>!rows||locale==='en'||!version?rows:rows.map(row=>({...row,title:row.title==null?null:contentText(locale,'section',row.key,'title',row.title),subtitle:row.subtitle==null?null:contentText(locale,'section',row.key,'subtitle',row.subtitle)})),[locale,rows,version]);
}
