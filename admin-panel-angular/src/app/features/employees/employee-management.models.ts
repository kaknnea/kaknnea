export interface Employee {
  id: number;
  employeeCode: string;
  fullName: string;
  phone?: string;
  email?: string;
  position?: string;
  department?: string;
  hireDate?: string;
  baseSalary: number;
  payType: string;
  status: string;
  notes?: string;
  openAdvanceBalance: number;
  unpaidExpenseTotal: number;
}

export interface EmployeeExpense {
  id: number;
  employeeId: number;
  employeeName: string;
  expenseDate: string;
  description: string;
  amount: number;
  paymentMethod: string;
  status: string;
  reference?: string;
  note?: string;
}

export interface EmployeeAdvance {
  id: number;
  employeeId: number;
  employeeName: string;
  advanceDate: string;
  type: string;
  amount: number;
  remainingBalance: number;
  repaymentMethod: string;
  installmentCount?: number;
  installmentAmount?: number;
  status: string;
  note?: string;
}

export interface EmployeeProfile {
  employee: Employee;
  currentMonthPayroll: number;
  openAdvanceBalance: number;
  unpaidExpenseTotal: number;
  expenses: EmployeeExpense[];
  advances: EmployeeAdvance[];
  payrollLines: any[];
}

export const today = () => new Date().toISOString().slice(0, 10);
