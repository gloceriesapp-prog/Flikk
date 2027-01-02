import { BackIcon } from '../../components/PartnerIcons';
import { parseMoneyInput, validVariantPrices } from '../../utils/moneyInput';
import { AppImage as Image } from '../../components/AppImage';
// Product detail — reached from ProductRow's "View" trigger on the
// catalog. A real pushed screen (native-stack, same as OrderDetailScreen),
// not a bottom sheet: the old ProductManageSheet modal grew a name field,
// a variable-length list of size cards, and an expanding "add a size"
// picker on top of that — a sheet capped at 86-88% height starts fighting
// its own ScrollView at that point (double-scroll, cramped cards, a Save
// bar competing for the same few inches). Instamart/Blinkit's own seller
// tools treat "edit an item" as a full page for exactly this reason: a
// sheet is for a shallow, 2-3-field action, not an editable list. Matches
// this app's own precedent too — OrderDetailScreen (P3) is a real screen
// for the same reason, not a sheet over the order queue.
//
// Product is read live from useCatalogStore by productId (not passed as a
// route param) — same reasoning as OrderDetailScreen reading its order
// from useOrdersStore: avoids pushing a whole product object (and its
// callbacks) through navigation params.

import * as ImagePicker from 'expo-image-picker';
import { compressImageToTarget } from '../../media/compressImage';
import { uploadProductPhoto } from '../../api/catalog';
import { ProductCategoryPicker } from '../catalog/components/ProductCategoryPicker';
import { useState } from 'react';
import { Delete02Icon, Edit02Icon, ShoppingBasketAdd01Icon } from '@hugeicons/core-free-icons';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ApiError } from '../../api/client';
import { AppIcon } from '../../components/AppIcon';
import { DismissKeyboardView } from '../../components/DismissKeyboardView';
import { colors } from '../../theme/tokens';
import { PLACEHOLDER_IMAGE_URI } from '../../theme/placeholderImage';
import { useCatalogStore } from '../../store/useCatalogStore';
import {
  hasUncountedVariant,
  packSizeError,
  standardSizeOptions,
  withStockCount,
  withStockToggle,
  type ProductVariant,
} from '../catalog/data';
import { suggestedMrp } from '../catalog/pricing';
import type { AppStackParamList } from '../../navigation/types';
import { AddSizeButton } from './components/AddSizeButton';
import { ProductVariantCard } from './components/ProductVariantCard';

type Props = NativeStackScreenProps<AppStackParamList, 'ProductDetail'>;

export function ProductDetailScreen({ route, navigation }: Props) {
  const product = useCatalogStore((state) => state.products.find((p) => p.id === route.params.productId));
  const updateProduct = useCatalogStore((state) => state.updateProduct);
  const deleteProduct = useCatalogStore((state) => state.deleteProduct);

  const [category, setCategory] = useState(product?.category ?? '');
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  // Off by default. Only small photos are changed (the server decides).
  const [improveQuality, setImproveQuality] = useState(false);
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  const [name, setName] = useState(product?.name ?? '');
  const [draft, setDraft] = useState<ProductVariant[]>(product?.variants ?? []);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!product) {
    navigation.navigate('Catalog');
    return null;
  }

  // Read through this instead of `product` inside the nested functions
  // below — TS narrows `product` to non-null here, but that narrowing
  // doesn't carry into a closure, so those functions would otherwise see
  // the original `PartnerProduct | undefined` type.
  const currentProduct = product;

  const addedLabels = new Set(draft.map((v) => v.label));
  const availableSizes = standardSizeOptions(category, currentProduct.variants).filter(
    (label) => !addedLabels.has(label)
  );

  function setVariantStock(variantId: string, isInStock: boolean) {
    Haptics.selectionAsync();
    setDraft((prev) => prev.map((v) => (v.id === variantId ? withStockToggle(v, isInStock) : v)));
  }

  function setVariantPrice(variantId: string, rawPrice: string) {
    const price = rawPrice === '' || rawPrice === '.' ? 0 : parseMoneyInput(rawPrice);
    if (price === null) return;
    setDraft((prev) =>
      prev.map((v) => {
        if (v.id !== variantId) return v;
        // Auto-fills a suggested MRP the moment a price is typed, only
        // while this variant's own MRP is still untouched.
        const originalPrice = v.originalPrice === undefined ? suggestedMrp(currentProduct.category, price) : v.originalPrice;
        return { ...v, price, originalPrice };
      }),
    );
  }

  function setVariantMrp(variantId: string, rawMrp: string) {
    const originalPrice = rawMrp === '' || rawMrp === '.' ? undefined : parseMoneyInput(rawMrp);
    if (originalPrice === null) return;
    setDraft((prev) => prev.map((v) => (v.id === variantId ? { ...v, originalPrice } : v)));
  }

  function setVariantQuantity(variantId: string, rawQty: string) {
    setDraft((prev) => prev.map((v) => (v.id === variantId ? withStockCount(v, rawQty) : v)));
  }

  function addVariant(label: string) {
    if (addedLabels.has(label)) return;
    Haptics.selectionAsync();
    setDraft((prev) => [...prev, { id: `new-${label}-${Date.now()}`, label, price: 0, isInStock: true }]);
  }

  function removeVariant(variantId: string) {
    // A product must always keep at least one purchasable size.
    if (draft.length <= 1) return;
    Haptics.selectionAsync();
    setDraft((prev) => prev.filter((v) => v.id !== variantId));
  }

  async function handlePhoto() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) { Alert.alert('Photo access needed', 'Allow photo access in device settings to change this image.'); return; }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (result.canceled || !result.assets[0]?.uri) return;
      setUploadingPhoto(true);
      setPhotoNote(null);
      const asset = result.assets[0];
      const compressed = await compressImageToTarget(asset.uri, asset.width);
      const photo = await uploadProductPhoto(compressed.base64, 'image/jpeg', improveQuality);
      setImageUrl(photo.url);
      setPhotoNote(photo.upscale === 'not_needed' ? 'Already large enough, so quality was not changed.'
        : photo.upscale === 'unavailable' || (improveQuality && !photo.upscale) ? 'Could not improve quality. Your photo was uploaded as it is.' : null);
    } catch (err) { Alert.alert('Photo upload failed', err instanceof Error ? err.message : 'Please try again.'); }
    finally { setUploadingPhoto(false); }
  }

  async function handleSave() {
    const sizeError = packSizeError(draft);
    if (sizeError) {
      Alert.alert('Check pack sizes', sizeError);
      return;
    }
    if (!validVariantPrices(draft)) { Alert.alert("Check prices", "Enter a store price or MRP for every size. MRP must be at least the store price."); return; }
    // Customers can only order counted packs — a size without a count
    // would stay unorderable, so ask for it before saving.
    if (hasUncountedVariant(draft)) {
      Alert.alert('Add stock counts', 'Enter how many packs you have for every size (0 if none).');
      return;
    }
    setSaving(true);
    try {
      const saved = await updateProduct(currentProduct.id, name.trim() || currentProduct.name, draft, { category, imageUrl });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // A live product's new name/prices wait for admin (migration 115);
      // stock changes are already live.
      if (saved?.approvalStatus === 'approved' && saved.hasPendingChanges) {
        Alert.alert('Sent for review', 'Your changes were saved. Changes requiring review stay pending until Gloceries approves them; stock updates are live now.');
      }
      navigation.navigate('Catalog');
    } catch (err) {
      Alert.alert('Could not save changes', err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  function handleDelete() {
    Alert.alert('Delete product?', `"${currentProduct.name}" will be removed from your catalog.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteProduct(currentProduct.id);
            navigation.navigate('Catalog');
          } catch (err) {
            Alert.alert('Could not delete product', err instanceof ApiError ? err.message : 'Please try again.');
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  }

  return (
    // Keyboard was covering the "Save changes" bar below (quantity
    // TextInputs inside the ScrollView, no keyboard-avoidance at all) —
    // same fix/reasoning as LoginScreen.tsx's own note.
    <DismissKeyboardView>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
    <SafeAreaView className="flex-1 bg-white" edges={['top']}>
      <View className="relative flex-row items-center px-5 py-3">
        {/* navigate, not goBack — this screen is only ever reached from
            Catalog, but goBack pops whatever the stack happens to hold at
            the time, which isn't guaranteed to be Catalog. navigate makes
            "back arrow → Inventory" true regardless of navigation history. */}
        <Pressable
          onPress={() => navigation.navigate('Catalog')}
          className="h-10 w-10 items-center justify-center rounded-full bg-gray-100"
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <BackIcon size={18} color={colors.ink} />
        </Pressable>

        <Text className="absolute left-0 right-0 text-center text-xl font-medium tracking-tight text-ink">
          Manage product
        </Text>

        <Pressable
          onPress={handleDelete}
          disabled={deleting}
          className="absolute right-5 h-10 w-10 items-center justify-center rounded-full bg-gray-100"
          style={({ pressed }) => ({ opacity: pressed || deleting ? 0.6 : 1 })}
        >
          {deleting ? <ActivityIndicator size="small" color={colors.ink} /> : <AppIcon icon={Delete02Icon} size={18} color="#D64545" />}
        </Pressable>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="gap-5 px-5 pb-6" keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center gap-3">
          <Pressable accessibilityLabel="Change product photo" disabled={uploadingPhoto} onPress={() => void handlePhoto()} className="h-16 w-16 overflow-hidden rounded-2xl bg-gray-100">
            <Image source={{ uri: imageUrl ?? PLACEHOLDER_IMAGE_URI }} className="h-full w-full" resizeMode="cover" />
          </Pressable>

          <View className="flex-1 gap-0.5">
            {/* Editable product name — plain TextInput styled to match the
                old static title, with a small pencil signaling it's
                tappable rather than leaving a shop owner to guess. */}
            <View className="flex-row items-center gap-1.5">
              <TextInput
                value={name}
                onChangeText={setName}
                className="flex-1 text-lg font-medium text-black tracking-tight"
                placeholder="Product name"
              />
              <AppIcon icon={Edit02Icon} size={14} color={`${colors.ink}90`} />
            </View>
            <Text className="text-sm font-medium text-ink/50 tracking-tight">
              {product.category} · {draft.length > 1 ? `${draft.length} sizes` : product.unit}
            </Text>
          </View>
        </View>

        <View className="gap-1">
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: improveQuality, disabled: uploadingPhoto }}
            disabled={uploadingPhoto}
            onPress={() => setImproveQuality((on) => !on)}
            className="min-h-11 flex-row items-center gap-3"
          >
            <View className="h-5 w-5 items-center justify-center rounded border" style={{ borderColor: colors.ink, backgroundColor: improveQuality ? colors.ink : 'transparent' }}>
              {improveQuality && <Text className="text-xs font-bold text-white">✓</Text>}
            </View>
            <Text className="text-sm text-ink">Improve quality</Text>
          </Pressable>
          {!uploadingPhoto && photoNote && <Text className="text-xs text-ink/70">{photoNote}</Text>}
        </View>

        <Text className="text-sm text-ink/60">{uploadingPhoto ? (improveQuality ? 'Uploading and improving photo…' : 'Uploading photo…') : 'Tap the photo to replace it. Changes may need approval.'}</Text>
        <ProductCategoryPicker selected={category} onSelect={setCategory} />

        <View className="gap-3">
          <View className="flex-row items-center">
            <AppIcon
              icon={ShoppingBasketAdd01Icon}
              size={16}
              color={`${colors.ink}80`}
            />

            <View className="ml-2 flex-row items-center">
              <Text className="text-lg font-medium tracking-tight text-ink/70">
                {draft.length > 1 ? 'Sizes, stock & price' : 'Stock & price'}
              </Text>

              <Text className="ml-0.5 text-base font-bold text-red-500">
                *
              </Text>
            </View>
          </View>

          {draft.map((variant, index) => (
            <ProductVariantCard
              key={variant.id}
              variant={variant}
              index={index}
              canRemove={draft.length > 1}
              onToggleStock={(isInStock) => setVariantStock(variant.id, isInStock)}
              onChangeSize={(label) => setDraft((previous) => previous.map((item) =>
                item.id === variant.id ? { ...item, label } : item))}
              onChangePrice={(text) => setVariantPrice(variant.id, text)}
              onChangeMrp={(text) => setVariantMrp(variant.id, text)}
              onChangeQuantity={(text) => setVariantQuantity(variant.id, text)}
              onRemove={() => removeVariant(variant.id)}
            />
          ))}

          <AddSizeButton
            availableSizes={availableSizes}
            onPickSize={addVariant}
          />
        </View>
      </ScrollView>

      {/* pb-9 (not pb-4) lifts the button well clear of the home indicator
          — matches OrderDetailScreen's own bottom-bar spacing. rounded-full
          + shadow instead of the old rounded-2xl flat fill, same pill
          language as SlideToConfirmButton elsewhere in this app. */}
      <View className="px-5 pb-9 pt-3">
        <Pressable
          onPress={handleSave}
          disabled={saving || uploadingPhoto}
          className="items-center justify-center rounded-full bg-black py-4 shadow-lg shadow-black/30"
          style={({ pressed }) => ({ opacity: pressed || saving ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}
        >
          {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text className="text-lg font-medium tracking-tight text-white">Save changes</Text>}
        </Pressable>
      </View>
    </SafeAreaView>
    </KeyboardAvoidingView>
    </DismissKeyboardView>
  );
}
