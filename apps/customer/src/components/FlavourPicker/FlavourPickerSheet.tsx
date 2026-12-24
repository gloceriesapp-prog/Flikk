import { ContentText } from "../../features/language/content/ContentText";
import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../AppIcon';
import { AppImage } from '../AppImage';
import { FlavourPickerCard } from './FlavourPickerCard';
import { styles } from './FlavourPicker.styles';
import { ProductServingOptions } from '../ProductDetailSheet/ProductServingOptions';
import { ProductPreorderOptions } from '../ProductDetailSheet/ProductPreorderOptions';
import { MAIN_PRODUCT_CHOICE, flavourChoices } from '../ProductDetailSheet/flavourSelection';
import { CartBar } from '../CartBar/CartBar';
import { useCartStore } from '../../store/useCartStore';
import { flavourPacks, productForOption } from './flavourPricing';
import type { Product } from '../../screens/home/products/types';
import { requiresChickenCut, type CutSize, type Serving } from '../../store/cartIdentity';
import type { CartPreorder } from '../../store/preorder';
import { PLACEHOLDER_IMAGE_URI } from '../../theme/placeholderImage';

interface Props {
  product: Product; visible: boolean; onClose: () => void; isAvailable: boolean; availabilityLabel?: string;
  // Opens the full product page (the header's chevron); hidden when absent.
  onOpenDetails?: () => void;
}

/** Mounted only by a card's Add action. Product-body navigation stays separate. */
export function FlavourPickerSheet(props: Props) {
  if (!props.visible) return null;
  return <FlavourPickerContent key={props.product.id} {...props} />;
}

// Quick-add tray: a floating card with the product at the top, any serving /
// cut / slot choices, then every pack (and flavour) in one sideways row.
function FlavourPickerContent({ product, onClose, isAvailable, availabilityLabel, onOpenDetails }: Props) {
  useLanguageRender();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const cartQuantity = useCartStore(state => state.items.reduce((total, item) => total + item.quantity, 0));
  const [serving, setServing] = useState<Serving | undefined>(product.servingOptions?.[0]);
  const [cuts, setCuts] = useState<Record<string, CutSize>>({});
  const [preorder, setPreorder] = useState<CartPreorder>();
  const flavours = flavourChoices(product);
  const options = flavours.length ? flavours : [{ id: MAIN_PRODUCT_CHOICE, name: product.name,
    imageUrl: product.imageUrl, isAvailable: product.isAvailable !== false && !product.mainSoldOut }];
  const choices = options.flatMap(option => flavourPacks(productForOption(product, option)).map(pack => ({ option, pack })));
  const chicken = requiresChickenCut(product);
  const renderChoice = (item: (typeof choices)[number]) => <FlavourPickerCard
    key={`${item.option.id}:${item.pack.id ?? 'base'}`} product={product} {...item} isAvailable={isAvailable}
    availabilityLabel={availabilityLabel} cut={chicken ? cuts[`${item.option.id}:${item.pack.id ?? 'base'}`] : undefined}
    showFlavour={flavours.length > 0}
    onSelectCut={chicken ? cut => setCuts(current => ({ ...current, [`${item.option.id}:${item.pack.id ?? 'base'}`]: cut })) : undefined}
    serving={(product.servingOptions?.length ?? 0) > 1 ? serving : undefined} preorder={preorder} />;
  const hasChoices = !!product.servingOptions?.length || !!product.preorder;
  const openDetails = onOpenDetails ? () => { onClose(); onOpenDetails(); } : undefined;
  return <Modal transparent animationType="slide" visible statusBarTranslucent onRequestClose={onClose}>
    <View style={[styles.overlay, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={translateUI("ui.8330a787d47ff85e", undefined, "Close pack picker")} />
      <View>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={translateUI("ui.11a6767d5674c7e4", undefined, "Done")} style={styles.done} hitSlop={6}>
          <Text style={styles.doneText}>{translateUI("ui.11a6767d5674c7e4", undefined, "Done")}</Text>
        </Pressable>
        <View style={[styles.container, { maxHeight: Math.min(height * 0.8, height - insets.top - 120) }]} accessibilityViewIsModal>
          <Pressable onPress={openDetails} disabled={!openDetails} accessibilityRole={openDetails ? 'button' : undefined}
            accessibilityLabel={openDetails ? translateUI("ui.4b3c6f15929b2817", {value1: product.name}, "{value1}, open product details") : undefined} style={styles.header}>
            <AppImage source={{ uri: product.imageUrl || PLACEHOLDER_IMAGE_URI }} style={styles.thumb} resizeMode="contain" accessible={false} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.headerName} numberOfLines={2} accessibilityRole="header"><ContentText entity="product" entityId={product.id} field="name" source={product.name} /></Text>
              {product.weight ? <Text style={styles.headerSub} numberOfLines={1}>{product.weight}</Text> : null}
            </View>
            {openDetails ? <AppIcon icon={ArrowRight01Icon} size={20} color="#151A17" strokeWidth={2} /> : null}
          </Pressable>
          <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
          {hasChoices ? <View style={styles.options}>
            {product.servingOptions?.length ? <ProductServingOptions options={product.servingOptions} selected={serving} onSelect={setServing} /> : null}
            {product.preorder ? <ProductPreorderOptions minQty={product.preorder.minQty} leadDays={product.preorder.leadDays} value={preorder} onChange={setPreorder} /> : null}
          </View> : null}
          <Text style={[styles.sectionTitle, { marginTop: 18 }]}>{chicken ? 'Select weight & cut size' : flavours.length ? translateUI("ui.513f302d5d63d684", undefined, "Select type & quantity") : translateUI("ui.58aa4e3a130efbd0", undefined, "Select quantity")}</Text>
          {chicken ? <View style={styles.landscapeList}>{choices.map(renderChoice)}</View> : <FlatList data={choices} extraData={cuts} horizontal keyExtractor={({ option, pack }) => `${option.id}:${pack.id ?? 'base'}`} nestedScrollEnabled
            contentContainerStyle={[styles.list, { alignItems: 'flex-start' }]} showsHorizontalScrollIndicator={false} initialNumToRender={4} windowSize={3}
            renderItem={({ item }) => renderChoice(item)} />}
          {requiresChickenCut(product) && product.bulkMinKg ? <Text style={[styles.hint, { paddingHorizontal: 20, paddingBottom: 14 }]}>Bulk orders from {product.bulkMinKg} kg require shop confirmation.</Text> : null}
          </ScrollView>
          {cartQuantity > 0 && <View style={[styles.cartFooter, { paddingBottom: 12 }]}><CartBar onBeforeNavigate={onClose} /></View>}
        </View>
      </View>
    </View>
  </Modal>;
}
