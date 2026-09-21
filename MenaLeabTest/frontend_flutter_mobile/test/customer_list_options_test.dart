// Ported from `frontend-flutter-pos/test/customer_list_options_test.dart`.
// The mobile Customers sort: one pick at a time — All (as loaded), Points
// (most first), Name (A→Z, by the name the row shows), Credit (highest
// balance owed first). It only re-orders; ties keep their current order.
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/features/pos/models/customer_models.dart';
import 'package:frontend_flutter_mobile/features/pos/utils/customer_list_options.dart';

Customer _c(
  int id,
  String name, {
  int points = 0,
  double credit = 0,
  String? nameKm,
  String displayName = '',
}) =>
    Customer.fromJson({
      'id': id,
      'nameEn': name,
      'nameKm': nameKm,
      'displayName': displayName,
      'loyaltyPoints': points,
      'creditBalance': credit,
    });

List<String> _names(List<Customer> customers) =>
    customers.map((c) => c.nameEn).toList();

/// Deliberately not in any sorted order — this is "the current order".
final _dara = _c(1, 'Dara', points: 50, credit: 0);
final _bopha = _c(2, 'Bopha', points: 300, credit: 4000);
final _chan = _c(3, 'Chan', points: 300, credit: 0);
final _anna = _c(4, 'Anna', points: 10, credit: 9000);
final _eve = _c(5, 'Eve', points: 0, credit: 4000);
final _current = [_dara, _bopha, _chan, _anna, _eve];

void main() {
  group('CustomerSort', () {
    test('all: the very same list, untouched', () {
      expect(identical(CustomerSort.all.apply(_current), _current), isTrue);
    });

    test(
        'points: most points first; customers with the same points keep '
        'their current order', () {
      expect(_names(CustomerSort.points.apply(_current)),
          ['Bopha', 'Chan', 'Dara', 'Anna', 'Eve']);
    });

    test(
        'credit: the highest balance owed first, customers who owe nothing '
        'last, ties in their current order', () {
      expect(_names(CustomerSort.credit.apply(_current)),
          ['Anna', 'Bopha', 'Eve', 'Dara', 'Chan']);
    });

    test('name: A to Z', () {
      expect(_names(CustomerSort.name.apply(_current)),
          ['Anna', 'Bopha', 'Chan', 'Dara', 'Eve']);
    });

    test('name sorting ignores case and surrounding spaces', () {
      final items = [_c(1, 'banana'), _c(2, ' Apple'), _c(3, 'cherry')];
      expect(_names(CustomerSort.name.apply(items)),
          [' Apple', 'banana', 'cherry']);
    });

    test(
        'name sorts on the name the row shows: the display name first, then '
        'the Khmer name, then the English one', () {
      final shown = [
        _c(1, 'Zzz', nameKm: 'ខ', displayName: 'Amy'), // shows "Amy"
        _c(2, 'Aaa', nameKm: 'ក'), // no display name → shows the Khmer "ក"
        _c(3, 'Mmm'), // no Khmer either → shows "Mmm"
      ];
      // Amy, then "ក" (Khmer sorts after Latin), and Mmm sits between:
      // "amy" < "mmm" < "ក".
      expect(_names(CustomerSort.name.apply(shown)), ['Zzz', 'Mmm', 'Aaa']);
    });

    test('sorting never hides a customer and never mutates the input', () {
      final before = _names(_current);
      for (final sort in CustomerSort.values) {
        expect(sort.apply(_current), hasLength(5));
      }
      expect(_names(_current), before);
    });

    test('customers that tie keep their current order', () {
      final items = [_c(1, 'Same'), _c(2, 'Same'), _c(3, 'Same')];
      for (final sort in CustomerSort.values) {
        expect(sort.apply(items).map((c) => c.id), [1, 2, 3]);
      }
    });
  });
}
