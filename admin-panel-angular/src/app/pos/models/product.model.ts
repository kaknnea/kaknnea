export interface Category {
  id: number;
  nameEn: string;
  nameKm: string;
  parentId?: number | null;
  active?: boolean;
}

export interface ProductImage {
  id?: number;
  url: string;
  primary?: boolean;
}

export interface ProductBundleComponent {
  id?: number;
  componentProductId: number;
  componentProductNameEn?: string;
  componentProductNameKm?: string;
  componentQuantity: number;
}

export interface Unit {
  id: number;
  code: string;
  name?: string;
  nameEn: string;
  nameKm: string;
  symbol: string;
  baseUnitGroup: string;
  baseUnitId?: number | null;
  baseUnitCode?: string | null;
  baseUnitName?: string | null;
  baseUnitNameEn?: string | null;
  baseUnitNameKm?: string | null;
  baseUnit: boolean;
  conversionFactor: number;
  active: boolean;
  productUsageCount?: number;
  supplierCatalogUsageCount?: number;
  usageCount?: number;
  derivedUnitCount?: number;
}

export interface ProductConversion {
  id?: number;
  sourceProductId: number;
  sourceProductNameEn?: string;
  targetProductId: number;
  targetProductNameEn?: string;
  sourceUnitId: number;
  sourceUnitCode?: string;
  targetUnitId: number;
  targetUnitCode?: string;
  ratio: number;
  conversionType: string;
  active: boolean;
}

export interface ProductHistoryEntry {
  source: string;
  eventType: string;
  quantity: number;
  notes?: string;
  createdAt: string;
}

export interface Product {
  id: number;
  sku: string;
  barcode: string;
  nameEn: string;
  nameKm: string;
  price: number;
  cost?: number;
  stock?: number;
  resolvedPrice?: number;
  active?: boolean;
  sellable?: boolean;
  purchasable?: boolean;
  trackInventory?: boolean;
  productType?: string;
  lowStockThreshold?: number;
  parentProductId?: number | null;
  parentProductNameEn?: string | null;
  variantLabel?: string | null;
  bundleMode?: string | null;
  imageUrl?: string | null;
  images?: ProductImage[];
  bundleComponents?: ProductBundleComponent[];
  categoryId?: number | null;
  categoryNameEn?: string;
  categoryNameKm?: string;
  saleUnitId?: number | null;
  saleUnitCode?: string | null;
  saleUnitBaseGroup?: string | null;
  saleUnitConversionFactor?: number | null;
  purchaseUnitId?: number | null;
  purchaseUnitCode?: string | null;
  stockUnitId?: number | null;
  stockUnitCode?: string | null;
  stockUnitBaseGroup?: string | null;
  stockUnitConversionFactor?: number | null;
  bestseller?: boolean;
  availableSaleQty?: number;
  outOfStock?: boolean;
  lowStock?: boolean;
}
