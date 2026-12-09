import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { IconBounceLoader } from '../../../components/loading/IconBounceLoader';

export function HomeLoader() {
  useLanguageRender();
  return <IconBounceLoader fullScreen testID="home-loading"
    label={translateUI("ui.a1b0c7e8da04c3e4", undefined, "Loading home products")} />;
}
