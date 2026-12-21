import { useEffect, useRef, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../components/AppIcon';
import { AppImage } from '../../components/AppImage';
import { LocalizedText as Text } from '../language/LocalizedText';
import { APP_FONT } from '../../theme/fonts';
import { useAppConfig } from '../../api/appConfig';
import { readRootPromotion, type RootPromotion } from '../../../../../packages/home-content/rootPromotion.js';

export function RootPromotionSheet({ enabled }: { enabled: boolean }) {
  const { copy } = useAppConfig();
  const candidate = readRootPromotion(copy);
  const [active, setActive] = useState<RootPromotion | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dismissed = useRef(new Set<string>());
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const candidateKey = candidate ? JSON.stringify(candidate) : '';
  useEffect(() => {
    if (!enabled || active || busy || !candidateKey) return;
    const promotion = JSON.parse(candidateKey) as RootPromotion;
    if (dismissed.current.has(promotion.id)) return;
    let current = true;
    void (async () => {
      try {
        const [closed, count] = await Promise.all([
          AsyncStorage.getItem(`root-promotion-dismissed:${promotion.id}`),
          AsyncStorage.getItem(`root-promotion-shown:${promotion.id}`),
        ]);
        const shown = Number(count || '0');
        if (!current || closed || dismissed.current.has(promotion.id) || !Number.isSafeInteger(shown) || shown < 0 || shown >= promotion.maxShows) return;
        await AsyncStorage.setItem(`root-promotion-shown:${promotion.id}`, String(shown + 1));
        if (current) setActive(promotion);
      } catch { /* Fail closed when display history cannot be read or saved. */ }
    })();
    return () => { current = false; };
  }, [enabled, active, busy, candidateKey]);
  const close = () => {
    if (!active) return;
    dismissed.current.add(active.id);
    void AsyncStorage.setItem(`root-promotion-dismissed:${active.id}`, 'true').catch(() => {});
    setActive(null); setError('');
  };
  const act = async () => {
    if (!active || busy) return;
    setBusy(true); setError('');
    try { if (active.buttonUrl) await Linking.openURL(active.buttonUrl); close(); }
    catch { setError('Could not open the link. Please try again.'); }
    finally { setBusy(false); }
  };
  if (!active) return null;
  return <Modal testID="root-promotion-modal" transparent visible animationType="slide" statusBarTranslucent onRequestClose={()=>{}}>
    <View style={styles.backdrop}>
      <View accessibilityViewIsModal style={styles.wrap}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close promotion" onPress={close} hitSlop={8} style={styles.close}><AppIcon icon={Cancel01Icon} size={24} color="#FFFFFF"/></Pressable>
        <View style={[styles.panel, {height:Math.min(height * 0.73, width * 1.2), paddingBottom:Math.max(insets.bottom, 16)}]}>
          <AppImage source={{uri:active.imageUrl}} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel={active.title}/>
          <View style={styles.footer}>
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{busy}} onPress={()=>void act()} style={[styles.button,busy&&{opacity:0.7}]}><Text style={styles.buttonText}>{busy ? 'Opening…' : active.buttonLabel}</Text></Pressable>
          </View>
        </View>
      </View>
    </View>
  </Modal>;
}
const styles=StyleSheet.create({
  backdrop:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(8,17,15,0.62)'},wrap:{width:'100%',maxWidth:620,alignSelf:'center'},
  close:{alignSelf:'center',width:42,height:42,borderRadius:21,backgroundColor:'rgba(12,25,22,0.86)',alignItems:'center',justifyContent:'center',marginBottom:20},
  panel:{overflow:'hidden',borderTopLeftRadius:36,borderTopRightRadius:36,backgroundColor:'#075443',justifyContent:'flex-end'},
  footer:{paddingHorizontal:20,paddingTop:16},button:{backgroundColor:'#FFFFFF',borderRadius:15,minHeight:54,padding:14,alignItems:'center',justifyContent:'center'},buttonText:{fontFamily:APP_FONT.semibold,fontSize:18,lineHeight:24,color:'#101714'},error:{fontSize:13,color:'#FFFFFF',backgroundColor:'#27392F',padding:8,borderRadius:8,marginBottom:8},
});
