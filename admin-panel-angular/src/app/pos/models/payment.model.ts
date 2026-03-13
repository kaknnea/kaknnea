export interface PaymentModel {
  id?: number;
  cartId: number;
  customerId?: number;
  storeId?: number;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMethod: PaymentMethod;
  transactionId?: string;
  referenceNumber?: string;
  errorMessage?: string;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  transactions?: TransactionResponse[];
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED'
}

export enum PaymentMethod {
  CASH = 'CASH',
  CREDIT_CARD = 'CREDIT_CARD',
  DEBIT_CARD = 'DEBIT_CARD',
  MOBILE_WALLET = 'MOBILE_WALLET',
  BANK_TRANSFER = 'BANK_TRANSFER'
}

export interface CreatePaymentRequest {
  cartId: number;
  paymentMethod: string;
  notes?: string;
}

export interface ProcessPaymentRequest {
  paymentId?: number;
  cardToken?: string;
  gatewayId?: string;
  billingZipCode?: string;
  notes?: string;
}

export interface RefundPaymentRequest {
  paymentId?: number;
  refundAmount: number;
  reason: string;
}

export interface PaymentResponse {
  id: number;
  cartId: number;
  customerId: number;
  storeId: number;
  amount: number;
  currency: string;
  status: string;
  paymentMethod: string;
  transactionId?: string;
  referenceNumber: string;
  errorMessage?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  transactions: TransactionResponse[];
}

export interface TransactionResponse {
  id: number;
  paymentId: number;
  transactionType: string;
  amount: number;
  status: string;
  gatewayTransactionId?: string;
  gatewayResponseCode?: string;
  gatewayResponseMessage?: string;
  processorName: string;
  lastFourDigits?: string;
  cardBrand?: string;
  authCode?: string;
  notes?: string;
  transactionDate: Date;
  createdAt: Date;
  createdBy?: string;
}

export interface PaymentStatusResponse {
  paymentId: number;
  status: string;
  statusDisplay: string;
  isCompleted: boolean;
  isFailed: boolean;
  errorMessage?: string;
  transactions: TransactionResponse[];
  updatedAt: Date;
}

export interface PaymentConfirmation {
  paymentId: number;
  cartId: number;
  orderId: number;
  totalAmount: number;
  currency: string;
  paymentMethod: string;
  transactionId: string;
  referenceNumber: string;
  confirmedAt: Date;
  receiptUrl: string;
  status: string;
}

export interface PaymentListResponse {
  payments: PaymentResponse[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
}

// Card validation models
export interface CardDetails {
  cardNumber: string;
  expiryMonth: number;
  expiryYear: number;
  cvv: string;
  cardholderName: string;
  billingZipCode?: string;
  notes?: string;
}

export interface PaymentFormState {
  payment?: PaymentResponse;
  isProcessing: boolean;
  isLoading: boolean;
  errorMessage?: string;
  successMessage?: string;
}
