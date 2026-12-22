import { create } from 'zustand';

export const useHeaderDeliveryScope = create<{ meat: boolean; setMeat: (meat: boolean) => void }>(set => ({
  meat: false,
  setMeat: meat => set(current => current.meat === meat ? current : { meat }),
}));

export function headerDeliveryCategories(route: string, meat: boolean, udupi: boolean): string[] {
  return route === 'Home' && meat && !udupi ? ['Meat'] : [];
}
