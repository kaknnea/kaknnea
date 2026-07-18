export interface PayrollLine {
  id: number;
  employeeName: string;
  basePay: number;
  bonus: number;
  deductions: number;
  advanceDeduction: number;
  netPay: number;
  note?: string;
}

export interface PayrollRun {
  id: number;
  periodStart: string;
  periodEnd: string;
  payDate: string;
  status: string;
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
  note?: string;
  lines: PayrollLine[];
}

export const today = () => new Date().toISOString().slice(0, 10);
