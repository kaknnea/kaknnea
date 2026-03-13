import { Product } from './product.model';

export interface ModifierSelectionItem {
  groupId: number;
  groupName: string;
  optionId: number;
  optionName: string;
  priceDelta: number;
}

export interface ModifierSelection {
  selections: ModifierSelectionItem[];
  totalDelta: number;
  summary: string;
}

export interface CartItem {
  id: string;
  product: Product;
  qty: number;
  discount: number;
  unitPrice?: number;
  note?: string;
  modifiers?: ModifierSelection;
  addedAt: number;
}
