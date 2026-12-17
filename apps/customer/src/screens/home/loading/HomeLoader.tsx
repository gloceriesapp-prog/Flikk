import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { HomeTabSkeleton } from './HomeTabSkeleton';

// App opening uses the same Home skeleton as every other Home load.
export function HomeLoader() {
  useLanguageRender();
  return <HomeTabSkeleton fill testID="home-loading"
    label={translateUI("ui.a1b0c7e8da04c3e4", undefined, "Loading home products")} />;
}
