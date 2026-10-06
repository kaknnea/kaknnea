import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_mobile_app/core/models/auth_models.dart';
import 'package:frontend_flutter_mobile_app/core/utils/financial_access.dart';

User _user(List<String> roles, [List<String>? permissions]) => User(
  id: 1,
  email: 'u@kaknnea.local',
  fullName: 'U',
  roles: roles,
  permissions: permissions,
);

/// Mirrors the backend: REPORTS_VIEW (or OWNER/MANAGER) reads the financial
/// reports; managing expenses / other income is a separate permission.
void main() {
  group('canViewFinancialReports', () {
    test('owner and manager', () {
      expect(FinancialAccess.canViewFinancialReports(_user(['OWNER'])), isTrue);
      expect(
        FinancialAccess.canViewFinancialReports(_user(['MANAGER'])),
        isTrue,
      );
    });

    test('an accountant with REPORTS_VIEW', () {
      expect(
        FinancialAccess.canViewFinancialReports(
          _user(['ACCOUNTANT'], ['REPORTS_VIEW']),
        ),
        isTrue,
      );
    });

    test('a cashier and a signed-out user do not', () {
      expect(
        FinancialAccess.canViewFinancialReports(
          _user(['CASHIER'], ['POS_SALE']),
        ),
        isFalse,
      );
      expect(FinancialAccess.canViewFinancialReports(null), isFalse);
    });
  });

  group('managing is separate from viewing', () {
    test('REPORTS_VIEW alone cannot add or edit expenses', () {
      final viewer = _user(['ACCOUNTANT'], ['REPORTS_VIEW']);
      expect(FinancialAccess.canManageExpenses(viewer), isFalse);
    });

    test('EXPENSE_MANAGE or an owner/manager role can', () {
      expect(
        FinancialAccess.canManageExpenses(
          _user(['ACCOUNTANT'], ['REPORTS_VIEW', 'EXPENSE_MANAGE']),
        ),
        isTrue,
      );
      expect(FinancialAccess.canManageExpenses(_user(['MANAGER'])), isTrue);
      expect(FinancialAccess.canManageExpenses(_user(['CASHIER'])), isFalse);
    });

    test('other income also lets the accountant role manage it', () {
      expect(
        FinancialAccess.canManageOtherIncome(_user(['ACCOUNTANT'])),
        isTrue,
      );
      expect(FinancialAccess.canManageOtherIncome(_user(['CASHIER'])), isFalse);
    });
  });
}
