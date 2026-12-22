import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { Platform, Pressable, View } from 'react-native';

interface Props {
  building: string;
  area: string;
  landmark: string;
  onChangeBuilding: (value: string) => void;
  onChangeLandmark: (value: string) => void;
  onChangePin?: () => void;
}

const LABEL_CLASS = `${Platform.OS === 'ios' ? 'text-[15px]' : 'text-[13px]'} font-medium text-ink/80`;
const INPUT_CLASS = `min-h-[52px] rounded-xl border border-[#E8E8ED] bg-[#FAFAFA] px-3.5 py-3 ${Platform.OS === 'ios' ? 'text-[16px]' : 'text-[14px]'} font-medium text-ink`;

export function LocationDetailsCard({ building, area, landmark, onChangeBuilding, onChangeLandmark, onChangePin }: Props) {
  useLanguageRender();
  return <View className="gap-4 rounded-2xl bg-white p-4">
    <View className="gap-1.5">
      <Text accessibilityRole="header" className={`${Platform.OS === 'ios' ? 'text-[18px]' : 'text-[16px]'} font-semibold text-black`}>{translateUI("ui.be044d5bfda3d556", undefined, "Help your rider find your door")}</Text>
      <Text className={`${Platform.OS === 'ios' ? 'text-[14px] leading-[20px]' : 'text-[12px] leading-[18px]'} text-ink/60`}>{translateUI("ui.47732387b91723a6", undefined, "Add your house details and a nearby landmark for an easier delivery.")}</Text>
    </View>
    <View className="gap-2">
      <Text className={LABEL_CLASS}>{translateUI("ui.500758af35fbefdf", undefined, "House/flat number/building name ")}<Text className="text-danger">*</Text></Text>
      <TextInput accessibilityLabel={translateUI("ui.eab05915f9e29d7e", undefined, "House/flat number/building name")} value={building} onChangeText={onChangeBuilding}
        placeholder={translateUI("ui.5fc1e254525d30b4", undefined, "e.g. 4B, Shanti Nivas")} placeholderTextColor="#8B9392" maxLength={150} autoCapitalize="sentences" className={INPUT_CLASS} />
    </View>
    <View className="gap-2">
      <View className="flex-row items-center justify-between gap-3">
        <Text className={`min-w-0 flex-1 ${LABEL_CLASS}`}>{translateUI("ui.14d7b6fdf4975178", undefined, "Area/sector/locality")}</Text>
        {onChangePin && <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.2ae6c974eec6c94c", undefined, "Change map location")} onPress={onChangePin} hitSlop={8}>
          <Text className={`${Platform.OS === 'ios' ? 'text-[14px]' : 'text-[13px]'} font-semibold text-[#155DFC]`}>{translateUI("ui.c0bf75bd78bf9572", undefined, "Change")}</Text>
        </Pressable>}
      </View>
      <TextInput accessibilityLabel={translateUI("ui.14d7b6fdf4975178", undefined, "Area/sector/locality")} value={area} editable={false} multiline className={INPUT_CLASS} />
      <Text className={`${Platform.OS === 'ios' ? 'text-[14px] leading-[20px]' : 'text-[12px] leading-[18px]'} text-ink/60`}>{translateUI("ui.3d56d71fd76281b3", undefined, "Filled from your selected map location.")}</Text>
    </View>
    <View className="gap-2">
      <Text className={LABEL_CLASS}>{translateUI("ui.5e4815e9642ebfb3", undefined, "Landmark ")}<Text className="text-danger">*</Text></Text>
      <TextInput accessibilityLabel={translateUI("ui.3ba4f61a5e803100", undefined, "Landmark")} value={landmark} onChangeText={onChangeLandmark}
        placeholder={translateUI("ui.3ade959fcc5701a2", undefined, "e.g. Opposite Achada School")} placeholderTextColor="#8B9392" maxLength={200} autoCapitalize="sentences" className={INPUT_CLASS} />
    </View>
  </View>;
}
