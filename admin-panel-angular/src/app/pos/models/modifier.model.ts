export interface ModifierOption {
  id: number;
  nameEn: string;
  nameKm: string;
  priceDelta: number;
  active: boolean;
  displayOrder: number;
}

export interface ModifierGroup {
  id: number;
  nameEn: string;
  nameKm: string;
  required: boolean;
  multiSelect: boolean;
  active: boolean;
  displayOrder: number;
  options: ModifierOption[];
}

export interface ProductModifierGroup {
  groupId: number;
  groupNameEn: string;
  groupNameKm: string;
  required: boolean;
  multiSelect: boolean;
  options: ModifierOption[];
}
