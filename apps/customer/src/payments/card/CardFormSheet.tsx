import { Modal } from 'react-native';
import { AddCardForm, type CardFailure } from './AddCardForm';
import type { CardFields } from './cardValidation';

export interface CardFormSheetProps {
  visible: boolean;
  subtitle: string;
  amount: number;
  onClose: () => void;
  onProceed: (card: CardFields) => Promise<CardFailure | void>;
}

// Add New Card over the cart. Mounted only while open, so the typed card is
// discarded with the sheet.
export function CardFormSheet({ visible, subtitle, amount, onClose, onProceed }: CardFormSheetProps) {
  return <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
    {visible ? <AddCardForm subtitle={subtitle} amount={amount} onBack={onClose} onProceed={onProceed} /> : null}
  </Modal>;
}
