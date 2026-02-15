export interface Category {
  id: number;
  nameEn: string;
  nameKm: string;
  active?: boolean;
}

export interface ProductImage {
  id?: number;
  url: string;
  primary?: boolean;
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
  active?: boolean;
  trackInventory?: boolean;
  imageUrl?: string | null;
  images?: ProductImage[];
  categoryId?: number | null;
  bestseller?: boolean;
  outOfStock?: boolean;
}
