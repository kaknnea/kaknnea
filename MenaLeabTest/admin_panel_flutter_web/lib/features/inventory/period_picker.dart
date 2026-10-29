import 'package:flutter/material.dart';

import 'inventory_api.dart' show isoDate;
import 'inventory_insights_api.dart';

/// The period of an insight page, as the POS's report filter offers it: Today, the last 7 days, this month, or any range from the calendar.
class PeriodPicker extends StatelessWidget {
  const PeriodPicker({super.key, required this.span, required this.onChanged});

  final DateSpan span;
  final ValueChanged<DateSpan> onChanged;

  static DateTime _today() {
    final DateTime n = DateTime.now();
    return DateTime(n.year, n.month, n.day);
  }

  static Map<String, DateSpan> presets() {
    final DateTime t = _today();
    return {
      'today': DateSpan(t, t),
      'week': DateSpan(t.subtract(const Duration(days: 6)), t),
      'month': DateSpan(DateTime(t.year, t.month), t),
    };
  }

  @override
  Widget build(final BuildContext context) {
    final Map<String, DateSpan> p = presets();
    final String selected = p.entries.where((e) => e.value == span).map((e) => e.key).firstOrNull ?? 'custom';
    return Wrap(
      spacing: 12,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        SegmentedButton<String>(
          key: const ValueKey('period'),
          showSelectedIcon: false,
          segments: const [
            ButtonSegment(value: 'today', label: Text('Today')),
            ButtonSegment(value: 'week', label: Text('Last 7 days')),
            ButtonSegment(value: 'month', label: Text('This month')),
            ButtonSegment(value: 'custom', label: Text('Custom'), icon: Icon(Icons.date_range, size: 18)),
          ],
          selected: {selected},
          onSelectionChanged: (s) async {
            if (s.first != 'custom') return onChanged(p[s.first]!);
            final DateTimeRange? picked = await showDateRangePicker(
              context: context,
              firstDate: DateTime(2020),
              lastDate: _today().add(const Duration(days: 1)),
              initialDateRange: DateTimeRange(start: span.from, end: span.to),
            );
            if (picked != null) onChanged(DateSpan(picked.start, picked.end));
          },
        ),
        Text(
          span.from == span.to ? isoDate(span.from) : '${isoDate(span.from)} → ${isoDate(span.to)}',
          key: const ValueKey('period-label'),
        ),
      ],
    );
  }
}
