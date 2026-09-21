import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/core/providers/language_provider.dart';
import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/dining_session_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/receipt_models.dart';
import 'package:frontend_flutter_mobile/features/pos/services/dining_session_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/printing/receipt_view_model.dart';
import 'package:frontend_flutter_mobile/l10n/generated/app_localizations.dart';

final _l10n = lookupAppLocalizations(const Locale('en'));

/// Records every `post` so the service tests can assert on the exact path +
/// body the backend contract (`DiningSessionDtos.CombinedBillPayRequest` /
/// `CombinedBillCreditRequest`) expects, without a network.
class _RecordingApi extends ApiService {
  final List<({String path, Object? data})> posts = [];
  Map<String, dynamic> nextResponse = const {};

  @override
  Future<T> post<T>(
    final String path, {
    final Object? data,
    final Map<String, dynamic>? queryParameters,
    final T Function(Object? data)? fromJson,
  }) async {
    posts.add((path: path, data: data));
    return nextResponse as T;
  }
}

Map<String, dynamic> _item(String name, double qty, double price) => {
  'saleId': 1,
  'saleNumber': 'TKT-1',
  'productNameEn': name,
  'quantity': qty,
  'unitPrice': price,
  'lineTotal': qty * price,
};

Map<String, dynamic> _ticket(String number, List<Map<String, dynamic>> items) =>
    {
      'saleNumber': number,
      'items': items,
      'subtotal': 10,
      'discountAmount': 1,
      'taxAmount': 0,
      'grandTotal': 9,
    };

Map<String, dynamic> _tableSection(String table, String ticketNo) => {
  'sessionId': 1,
  'tableNumber': table,
  'items': [_item('Tea', 1, 10)],
  'tickets': [
    _ticket(ticketNo, [_item('Tea', 1, 10)]),
  ],
  'subtotal': 10,
  'taxAmount': 0,
  'grandTotal': 9,
};

ReceiptViewModel _sessionVm({
  List<BillTicketSummary>? tickets,
  List<TableBillSection>? tableSections,
  double? localKhrUsdRate,
  String? currency,
  double total = 20,
}) => ReceiptViewModel.fromSessionBill(
  language: AppLanguage.en,
  l10n: _l10n,
  items: [DiningSessionBillItem.fromJson(_item('Tea', 2, 10))],
  tickets: tickets,
  tableSections: tableSections,
  subtotal: total,
  total: total,
  currency: currency,
  localKhrUsdRate: localKhrUsdRate,
);

void main() {
  group('CombinedBillReceipt / CombinedBillCreditReceipt models', () {
    test('CombinedBillReceipt parses loyalty + customer fields', () {
      final r = CombinedBillReceipt.fromJson({
        'combinedBillNumber': 'CB-1',
        'tables': [_tableSection('T1', 'TKT-1'), _tableSection('T2', 'TKT-2')],
        'subtotal': 20,
        'taxAmount': 0,
        'grandTotal': 20,
        'amountPaid': 20,
        'changeAmount': 0,
        'discountAmount': 2.5,
        'redeemedRewardName': 'Free coffee',
        'pointsRedeemed': 50,
        'pointsEarned': 7,
        'customerLoyaltyPoints': 120,
        'customerId': 9,
        'customerName': 'Sok',
      });
      expect(r.tables, hasLength(2));
      expect(r.allItems, hasLength(2));
      expect(r.discountAmount, 2.5);
      expect(r.redeemedRewardName, 'Free coffee');
      expect(r.pointsRedeemed, 50);
      expect(r.pointsEarned, 7);
      expect(r.customerLoyaltyPoints, 120);
      expect(r.customerId, 9);
      expect(r.customerName, 'Sok');
    });

    test('CombinedBillReceipt loyalty fields default to "nothing" when the '
        'backend omits them (loyalty-blind combined bill)', () {
      final r = CombinedBillReceipt.fromJson({
        'tables': const [],
        'subtotal': 1,
        'taxAmount': 0,
        'grandTotal': 1,
        'amountPaid': 1,
        'changeAmount': 0,
      });
      expect(r.discountAmount, 0);
      expect(r.pointsRedeemed, 0);
      expect(r.pointsEarned, 0);
      expect(r.redeemedRewardName, isNull);
      expect(r.customerId, isNull);
      expect(r.customerLoyaltyPoints, isNull);
    });

    test('CombinedBillCreditReceipt parses the debt-path response', () {
      final r = CombinedBillCreditReceipt.fromJson({
        'combinedBillNumber': 'CB-2',
        'tables': [_tableSection('T1', 'TKT-1')],
        'subtotal': 10,
        'taxAmount': 0,
        'grandTotal': 10,
        'customerId': 4,
        'customerName': 'Dara',
        'creditAmount': 10,
        'dueAt': '2026-10-01T00:00:00Z',
        'creditedAt': '2026-09-01T00:00:00Z',
      });
      expect(r.combinedBillNumber, 'CB-2');
      expect(r.customerId, 4);
      expect(r.creditAmount, 10);
      expect(r.dueAt, '2026-10-01T00:00:00Z');
      expect(r.allItems, hasLength(1));
    });
  });

  group('ApiDiningSessionService combined endpoints', () {
    test('payCombined posts sessionIds + payments, and omits customerId/'
        'redeemedRewardId when null', () async {
      final api = _RecordingApi()
        ..nextResponse = {
          'tables': const [],
          'subtotal': 0,
          'taxAmount': 0,
          'grandTotal': 0,
          'amountPaid': 0,
          'changeAmount': 0,
        };
      final service = ApiDiningSessionService(api);
      await service.payCombined(const [1, 2], const [
        {'method': 'CASH', 'amount': 20.0},
      ]);
      expect(api.posts.single.path, '/api/pos/dining-sessions/pay-combined');
      expect(api.posts.single.data, {
        'sessionIds': [1, 2],
        'payments': [
          {'method': 'CASH', 'amount': 20.0},
        ],
      });
    });

    test('payCombined forwards customerId and redeemedRewardId when given',
        () async {
      final api = _RecordingApi()
        ..nextResponse = {
          'tables': const [],
          'subtotal': 0,
          'taxAmount': 0,
          'grandTotal': 0,
          'amountPaid': 0,
          'changeAmount': 0,
        };
      await ApiDiningSessionService(api).payCombined(
        const [1, 2],
        const [
          {'method': 'CASH', 'amount': 20.0},
        ],
        customerId: 9,
        redeemedRewardId: 3,
      );
      final body = api.posts.single.data! as Map<String, dynamic>;
      expect(body['customerId'], 9);
      expect(body['redeemedRewardId'], 3);
    });

    test('creditCombined posts to /credit-combined with a required customer '
        'and only the optional fields that are non-empty', () async {
      final api = _RecordingApi()
        ..nextResponse = {
          'tables': const [],
          'subtotal': 0,
          'taxAmount': 0,
          'grandTotal': 0,
          'creditAmount': 0,
        };
      final service = ApiDiningSessionService(api);

      await service.creditCombined(
        const [1, 2],
        customerId: 4,
        dueDate: '2026-10-01',
        notes: '',
      );
      expect(api.posts.last.path, '/api/pos/dining-sessions/credit-combined');
      // Empty notes and a null expiresAt are omitted, not sent as blanks.
      expect(api.posts.last.data, {
        'sessionIds': [1, 2],
        'customerId': 4,
        'dueDate': '2026-10-01',
      });

      await service.creditCombined(
        const [1, 2],
        customerId: 4,
        expiresAt: '2026-11-01',
        notes: 'pays monthly',
      );
      final body = api.posts.last.data! as Map<String, dynamic>;
      expect(body['expiresAt'], '2026-11-01');
      expect(body['notes'], 'pays monthly');
      expect(body.containsKey('dueDate'), isFalse);
    });
  });

  group('ReceiptViewModel.fromSessionBill grouping', () {
    test('single-table bill: tickets become ticketGroups with their own '
        'Subtotal/Discount/Total; no tableGroups', () {
      final vm = _sessionVm(
        tickets: [
          BillTicketSummary.fromJson(_ticket('TKT-1', [_item('Tea', 1, 10)])),
          BillTicketSummary.fromJson(_ticket('TKT-2', [_item('Cake', 1, 10)])),
        ],
      );
      expect(vm.tableGroups, isNull);
      expect(vm.ticketGroups, hasLength(2));
      expect(vm.ticketGroups!.first.ticketNumber, 'TKT-1');
      expect(vm.ticketGroups!.first.subtotal, 10);
      expect(vm.ticketGroups!.first.discountAmount, 1);
      expect(vm.ticketGroups!.first.total, 9);
      expect(vm.ticketGroups!.last.lines.single.name, 'Cake');
      // The flat list stays populated as the fallback / Khmer-scan source.
      expect(vm.lines, hasLength(1));
    });

    test('multi-table bill: tableSections become tableGroups (each nesting '
        'its own tickets) and take precedence over plain tickets', () {
      final vm = _sessionVm(
        tickets: [
          BillTicketSummary.fromJson(_ticket('IGNORED', [_item('X', 1, 1)])),
        ],
        tableSections: [
          TableBillSection.fromJson(_tableSection('T1', 'TKT-1')),
          TableBillSection.fromJson(_tableSection('T2', 'TKT-2')),
        ],
      );
      expect(vm.ticketGroups, isNull);
      expect(vm.tableGroups, hasLength(2));
      expect(vm.tableGroups![0].tableNumber, 'T1');
      expect(vm.tableGroups![1].tableNumber, 'T2');
      expect(vm.tableGroups![1].tickets.single.ticketNumber, 'TKT-2');
    });

    test('no tickets and no tableSections leaves both groupings null '
        '(flat rendering, unchanged from before)', () {
      final vm = _sessionVm();
      expect(vm.ticketGroups, isNull);
      expect(vm.tableGroups, isNull);
    });

    test('empty tickets list does not produce an empty ticketGroups', () {
      final vm = _sessionVm(tickets: const []);
      expect(vm.ticketGroups, isNull);
    });
  });

  group('ReceiptViewModel.roundGroups', () {
    ReceiptViewModel bill(List<String?> rounds, {bool isBill = true}) {
      return ReceiptViewModel(
        language: AppLanguage.en,
        businessName: 'B',
        invoiceNumber: '1',
        date: '',
        time: '',
        lines: [
          for (var i = 0; i < rounds.length; i++)
            ReceiptLineViewModel(
              name: 'Item$i',
              qty: 1,
              unitPrice: 2,
              lineTotal: 2,
              roundId: rounds[i],
            ),
        ],
        subtotal: 2.0 * rounds.length,
        total: 2.0 * rounds.length,
        footer: '',
        isBill: isBill,
      );
    }

    test('groups a pre-payment bill by QR order round, in order of first '
        'appearance, each with its own subtotal', () {
      final groups = bill(['a', 'a', 'b']).roundGroups!;
      expect(groups.map((g) => g.roundNumber), [1, 2]);
      expect(groups[0].lines, hasLength(2));
      expect(groups[0].subtotal, 4);
      expect(groups[1].subtotal, 2);
    });

    test('a single round (or no rounds at all) is not grouped', () {
      expect(bill(['a', 'a']).roundGroups, isNull);
      expect(bill([null, null]).roundGroups, isNull);
    });

    test('a paid receipt (not isBill) is never grouped by round', () {
      expect(bill(['a', 'b'], isBill: false).roundGroups, isNull);
    });
  });

  group('KHR -> USD display', () {
    test('shown for a KHR bill with a saved local rate', () {
      final d = _sessionVm(localKhrUsdRate: 4000, total: 10000).khrToUsdDisplay!;
      expect(d.rateLine, '1\$ = 4000៛');
      expect(d.totalLine, 'Total \$ = 2.50\$');
    });

    test('an unset currency counts as KHR (store default)', () {
      expect(
        _sessionVm(localKhrUsdRate: 4100, currency: '').khrToUsdDisplay,
        isNotNull,
      );
    });

    test('hidden without a rate, with a non-positive rate, or on a USD bill',
        () {
      expect(_sessionVm().khrToUsdDisplay, isNull);
      expect(_sessionVm(localKhrUsdRate: 0).khrToUsdDisplay, isNull);
      expect(
        _sessionVm(localKhrUsdRate: 4000, currency: 'USD').khrToUsdDisplay,
        isNull,
      );
    });

    test('is independent of the frozen USD->KHR exchangeRateKhr', () {
      final vm = ReceiptViewModel.fromSessionBill(
        language: AppLanguage.en,
        l10n: _l10n,
        items: const [],
        subtotal: 1,
        total: 1,
        currency: 'USD',
        exchangeRateKhr: 4100,
        localKhrUsdRate: 4000,
      );
      // USD bill: the KHR total line (showExchangeRate) shows, the KHR->USD
      // informational block does not — they never double up.
      expect(vm.showExchangeRate, isTrue);
      expect(vm.khrToUsdDisplay, isNull);
    });
  });

  group('ReceiptViewModel.fromReceiptResponse credit + rate fallback', () {
    test('carries credit status, due date and remaining balance', () {
      final vm = ReceiptViewModel.fromReceiptResponse(
        ReceiptResponse(
          saleId: 1,
          creditStatus: 'PARTIALLY_PAID',
          creditDueAt: '2026-10-05T00:00:00Z',
          remainingBalance: 4.5,
        ),
        AppLanguage.en,
        _l10n,
      );
      expect(vm.creditStatus, 'PARTIALLY_PAID');
      expect(vm.creditStatusDisplay, isNotEmpty);
      expect(vm.creditStatusDisplay, isNot('PARTIALLY_PAID'));
      expect(vm.creditDueAt, isNotNull);
      expect(vm.remainingBalance, 4.5);
    });

    test('a non-credit sale has no credit block', () {
      final vm = ReceiptViewModel.fromReceiptResponse(
        ReceiptResponse(saleId: 1),
        AppLanguage.en,
        _l10n,
      );
      expect(vm.creditStatus, isNull);
      expect(vm.creditStatusDisplay, isNull);
      expect(vm.creditDueAt, isNull);
    });

    test('exchangeRateKhrFallback fills in only when the sale has no frozen '
        'rate of its own', () {
      final frozen = ReceiptViewModel.fromReceiptResponse(
        ReceiptResponse(saleId: 1, currency: 'USD', exchangeRateKhr: 4000),
        AppLanguage.en,
        _l10n,
        exchangeRateKhrFallback: 4200,
      );
      expect(frozen.exchangeRateKhr, 4000);

      final legacy = ReceiptViewModel.fromReceiptResponse(
        ReceiptResponse(saleId: 1, currency: 'USD'),
        AppLanguage.en,
        _l10n,
        exchangeRateKhrFallback: 4200,
      );
      expect(legacy.exchangeRateKhr, 4200);
    });
  });

  group('CartItem API shape', () {
    test('flattened backend line keeps taxRate (held-ticket bill tax) and '
        'roundId (QR order rounds)', () {
      final item = CartItem.fromJson({
        'id': 5,
        'productId': 7,
        'productNameEn': 'Tea',
        'unitPrice': 10,
        'taxRate': 0.1,
        'quantity': 2,
        'roundId': 'round-a',
      });
      expect(item.product.taxRate, 0.1);
      expect(item.roundId, 'round-a');
    });

    test('flattened line with no taxRate defaults to untaxed', () {
      final item = CartItem.fromJson({
        'id': 5,
        'productId': 7,
        'productNameEn': 'Tea',
        'unitPrice': 10,
        'quantity': 2,
      });
      expect(item.product.taxRate, 0);
      expect(item.roundId, isNull);
    });

    test('roundId survives a local toJson/fromJson round trip and copyWith',
        () {
      final original = CartItem.fromJson({
        'id': 5,
        'productId': 7,
        'productNameEn': 'Tea',
        'unitPrice': 10,
        'quantity': 1,
        'roundId': 'r1',
      });
      final again = CartItem.fromJson(original.toJson());
      expect(again.roundId, 'r1');
      expect(original.copyWith(qty: 3).roundId, 'r1');
      expect(original.copyWith(roundId: 'r2').roundId, 'r2');
    });
  });
}
