export interface RecipeLineRow {
  id?: number;
  componentProductId: number | null;
  componentProductNameEn?: string;
  componentQuantity: number;
  componentStockUnitCode?: string | null;
}

export interface RecipeRow {
  id: number;
  name: string;
  outputProductId: number;
  outputProductNameEn: string;
  outputQuantity: number;
  active: boolean;
  notes: string | null;
  lines: RecipeLineRow[];
}

export interface OrderLineRow {
  id: number;
  componentProductId: number;
  componentProductNameEn: string;
  plannedQuantity: number;
  consumedQuantity: number;
}

export interface OrderRow {
  id: number;
  orderNumber: string | null;
  recipeId: number;
  recipeName: string;
  storeId: number;
  storeName: string;
  status: string;
  plannedQuantity: number;
  producedQuantity: number;
  wasteQuantity: number;
  yieldPercent: number | null;
  createdBy: string | null;
  postedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  notes: string | null;
  lines: OrderLineRow[];
}

export interface StoreOption {
  id: number;
  name: string;
}

export interface TrackedProduct {
  id: number;
  nameEn: string;
  stockUnitCode?: string;
}

export interface ComponentAvailability {
  productId: number;
  productNameEn: string;
  stockUnitCode: string | null;
  required: number;
  onHand: number;
  sufficient: boolean;
}

export function productionStatusClass(status: string): string {
  const base = 'pos-pill ';
  switch (status) {
    case 'DRAFT':
      return base + 'bg-slate-100 text-slate-600';
    case 'IN_PROGRESS':
      return base + 'bg-blue-100 text-blue-700';
    case 'COMPLETED':
      return base + 'pos-pill-success';
    case 'CANCELLED':
      return base + 'pos-pill-danger';
    default:
      return base + 'bg-slate-100 text-slate-500';
  }
}

export function productionYieldClass(yieldPercent: number | null): string {
  if (yieldPercent == null) return 'bg-slate-100 text-slate-500';
  if (yieldPercent >= 95) return 'bg-emerald-100 text-emerald-700';
  if (yieldPercent >= 80) return 'bg-amber-100 text-amber-700';
  return 'bg-rose-100 text-rose-700';
}

export function productionWastePercent(order: OrderRow): number {
  if (!order.producedQuantity) return 0;
  return (Number(order.wasteQuantity) / Number(order.producedQuantity)) * 100;
}
