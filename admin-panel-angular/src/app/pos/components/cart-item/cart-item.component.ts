/**
 * Cart Item Component
 * Displays individual cart items with quantity, price, note editing, and discount.
 */

import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CartItem } from '../../models/cart.model';

@Component({
  selector: 'app-cart-item',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './cart-item.component.html',
  styleUrls: ['./cart-item.component.css']
})
export class CartItemComponent {
  @Input() item!: CartItem;
  @Output() removeItem = new EventEmitter<number>();
  @Output() updateQuantity = new EventEmitter<number>();
  @Output() updateNote = new EventEmitter<string | null>();
  @Output() updateDiscount = new EventEmitter<number>();
  @Output() updateUnitPrice = new EventEmitter<number>();

  quantity: number = 0;
  note: string = '';
  showNoteEditor: boolean = false;
  showDiscountEditor: boolean = false;
  editDiscount: number = 0;
  editNote: string = '';

  ngOnInit(): void {
    this.quantity = this.item.quantity;
    this.note = (this.item as any).note || '';
  }

  ngOnChanges(): void {
    this.quantity = this.item.quantity;
    this.note = (this.item as any).note || '';
  }

  onQuantityChange(): void {
    if (this.quantity > 0 && this.quantity <= 10000) {
      this.updateQuantity.emit(this.quantity);
    }
  }

  onRemove(): void {
    if (this.item.id) {
      this.removeItem.emit(this.item.id);
    } else {
      this.removeItem.emit(0);
    }
  }

  incrementQuantity(): void {
    if (this.quantity < 10000) {
      this.quantity++;
      this.onQuantityChange();
    }
  }

  decrementQuantity(): void {
    if (this.quantity > 1) {
      this.quantity--;
      this.onQuantityChange();
    }
  }

  toggleNoteEditor(): void {
    this.editNote = this.note;
    this.showNoteEditor = !this.showNoteEditor;
    if (this.showDiscountEditor) {
      this.showDiscountEditor = false;
    }
  }

  saveNote(): void {
    const trimmed = this.editNote.trim();
    this.note = trimmed;
    this.updateNote.emit(trimmed || null);
    this.showNoteEditor = false;
  }

  cancelNote(): void {
    this.editNote = this.note;
    this.showNoteEditor = false;
  }

  toggleDiscountEditor(): void {
    this.editDiscount = this.item.discountAmount;
    this.showDiscountEditor = !this.showDiscountEditor;
    if (this.showNoteEditor) {
      this.showNoteEditor = false;
    }
  }

  saveDiscount(): void {
    if (this.editDiscount >= 0) {
      this.updateDiscount.emit(this.editDiscount);
    }
    this.showDiscountEditor = false;
  }

  cancelDiscount(): void {
    this.showDiscountEditor = false;
  }

  getSubtotal(): number {
    return (this.item.unitPrice || 0) * this.item.quantity;
  }

  getDiscount(): number {
    return this.item.discountAmount || 0;
  }

  getTotal(): number {
    return this.item.totalPrice || 0;
  }

  hasNote(): boolean {
    return this.note.length > 0;
  }
}
