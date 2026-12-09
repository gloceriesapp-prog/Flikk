// Alert.alert titles, messages and button labels written as English literals
// show in the chosen language when they are known UI messages (en.json), the
// same lookup LocalizedText uses. Installed once from LanguageBootstrap.
import { Alert, type AlertButton } from 'react-native';
import { translateCopy } from './translate';

let installed = false;
export function installLocalizedAlert() {
  if (installed) return;
  installed = true;
  const original = Alert.alert.bind(Alert);
  Alert.alert = (title, message, buttons, options) =>
    original(
      translateCopy(title),
      message === undefined ? message : translateCopy(message),
      buttons?.map((button: AlertButton) => (button.text ? { ...button, text: translateCopy(button.text) } : button)),
      options,
    );
}
