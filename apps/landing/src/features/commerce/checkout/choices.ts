// What carries over from /cart to /payment. Ids and a coupon code only; nothing
// here is trusted, the server prices the order again.
const read = (store: 'sessionStorage' | 'localStorage', key: string) => {
  try {
    return window[store].getItem(key) ?? '';
  } catch {
    return '';
  }
};
const write = (store: 'sessionStorage' | 'localStorage', key: string, value: string) => {
  try {
    window[store].setItem(key, value);
  } catch {
    // Private mode: the choice simply is not remembered.
  }
};
export const savedAddressId = () => read('sessionStorage', 'gloceries.web.address');
export const saveAddressId = (id: string) => write('sessionStorage', 'gloceries.web.address', id);
export const savedPromo = () => read('sessionStorage', 'gloceries.web.promo');
export const savePromo = (code: string) => write('sessionStorage', 'gloceries.web.promo', code);
export const lastChoice = () => read('localStorage', 'gloceries.web.pay');
export const saveLastChoice = (value: string) => write('localStorage', 'gloceries.web.pay', value);
