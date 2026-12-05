import { LocalizedText as Text } from "../language/LocalizedText";
import { translateUI, useLanguageRender } from "../language/translate";
import { View } from 'react-native';
import { runningUpdateIdentity as identity } from './nativeUpdateIdentity';

// Visible only in preview installations so device QA can read exact IDs without
// attaching a debugger to TestFlight or exposing diagnostics to normal customers.
export function PreviewUpdateInfo() {
  useLanguageRender();
  if (identity.channel !== 'preview') return null;
  return (
    <View testID="ota-preview-info" className="gap-2 rounded-2xl bg-gray-50 p-4">
      <Text accessibilityRole="header" className="text-base font-semibold text-ink">{translateUI("ui.410d5595dd747cfd", undefined, "Preview build")}</Text>
      <Text selectable className="text-sm text-ink/70">{translateUI("ui.89b5fbe00479e7f1", undefined, "Update: ")}{identity.updateId}</Text>
      <Text selectable className="text-sm text-ink/70">{translateUI("ui.9735936b52c0f54e", undefined, "Runtime: ")}{identity.runtimeVersion}</Text>
      <Text selectable className="text-sm text-ink/70">{translateUI("ui.1a5ac0bd0b6b5765", undefined, "Source: ")}{identity.sourceCommit}</Text>
      <Text className="text-sm text-ink/70">{identity.embedded ? translateUI("ui.a35eccb8b25bc41a", undefined, "Embedded bundle") : translateUI("ui.647e379b8e6bb6ca", undefined, "Downloaded update")}</Text>
    </View>
  );
}
