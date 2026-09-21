// Ported from `frontend-flutter-pos/lib/features/pos/utils/
// customer_list_options.dart` — the same picks, directions and tie rules. The
// one difference: this app's customer rows show `resolvedDisplayName` (not a
// name localized to the app language), so that is the name "Name" sorts on.

import '../models/customer_models.dart';

/// How the Customers screen orders its list. One pick at a time:
///
/// - [all]: the list exactly as loaded (today's order) — the default.
/// - [points]: most loyalty points first.
/// - [name]: A to Z by the name shown on the row.
/// - [credit]: highest credit balance (the amount the customer owes) first, so
///   whoever owes the most is at the top and customers with nothing owed are
///   last.
///
/// Sorting only re-orders — it never hides a customer. Customers that tie on
/// the picked value keep their current relative order.
enum CustomerSort {
  all,
  points,
  name,
  credit;

  /// [customers] re-ordered by this sort. Returns [customers] itself,
  /// untouched, for [all].
  List<Customer> apply(List<Customer> customers) {
    if (this == CustomerSort.all) return customers;

    // Dart's List.sort isn't stable, so remember each customer's current
    // position and use it as the tie-break.
    final indexed = [
      for (var i = 0; i < customers.length; i++)
        (index: i, customer: customers[i]),
    ];
    String nameOf(Customer c) => c.resolvedDisplayName.trim().toLowerCase();

    indexed.sort((a, b) {
      final x = a.customer;
      final y = b.customer;
      final c = switch (this) {
        CustomerSort.all => 0,
        CustomerSort.points => y.loyaltyPoints.compareTo(x.loyaltyPoints),
        CustomerSort.credit => y.creditBalance.compareTo(x.creditBalance),
        CustomerSort.name => nameOf(x).compareTo(nameOf(y)),
      };
      return c != 0 ? c : a.index.compareTo(b.index);
    });

    return [for (final e in indexed) e.customer];
  }
}
