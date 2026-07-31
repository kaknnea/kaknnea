import 'package:flutter/material.dart';

import '../../../core/config/pos_theme.dart';
import '../models/report_models.dart';

/// Immutable filter state driven by [ReportFilterBar]. Screens hold one of
/// these in their local state and pass it down, receiving updates via
/// [ReportFilterBar.onChanged] when the user taps "Apply" (or picks a
/// period preset / custom range).
class ReportFilterState {
  const ReportFilterState({
    required this.period,
    required this.from,
    required this.to,
    this.employeeId,
    this.fromHour = 0,
    this.toHour = 23,
  });

  final ReportPeriod period;
  final DateTime from;
  final DateTime to;
  final int? employeeId;
  final int fromHour;
  final int toHour;

  static String fmt(DateTime d) =>
      '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  String get fromStr => fmt(from);
  String get toStr => fmt(to);

  /// Default state: today's date, full 0-23 hour range, no employee filter.
  factory ReportFilterState.initial() {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    return ReportFilterState(period: ReportPeriod.today, from: today, to: today);
  }

  ReportFilterState copyWith({
    ReportPeriod? period,
    DateTime? from,
    DateTime? to,
    int? employeeId,
    bool clearEmployee = false,
    int? fromHour,
    int? toHour,
  }) {
    return ReportFilterState(
      period: period ?? this.period,
      from: from ?? this.from,
      to: to ?? this.to,
      employeeId: clearEmployee ? null : (employeeId ?? this.employeeId),
      fromHour: fromHour ?? this.fromHour,
      toHour: toHour ?? this.toHour,
    );
  }

  /// Resolves [period] to concrete [from]/[to] dates, keeping other fields.
  static ReportFilterState resolvePeriod(
    ReportFilterState state,
    ReportPeriod period, {
    DateTime? customFrom,
    DateTime? customTo,
  }) {
    final now = DateTime.now();
    DateTime from;
    DateTime to;
    switch (period) {
      case ReportPeriod.all:
        from = DateTime(2000, 1, 1);
        to = DateTime(now.year, now.month, now.day);
        break;
      case ReportPeriod.today:
        from = DateTime(now.year, now.month, now.day);
        to = from;
        break;
      case ReportPeriod.yesterday:
        final y = now.subtract(const Duration(days: 1));
        from = DateTime(y.year, y.month, y.day);
        to = from;
        break;
      case ReportPeriod.thisWeek:
        final monday = now.subtract(Duration(days: now.weekday - 1));
        from = DateTime(monday.year, monday.month, monday.day);
        to = from.add(const Duration(days: 6));
        break;
      case ReportPeriod.thisMonth:
        from = DateTime(now.year, now.month, 1);
        to = DateTime(now.year, now.month + 1, 0);
        break;
      case ReportPeriod.thisYear:
        from = DateTime(now.year, 1, 1);
        to = DateTime(now.year, 12, 31);
        break;
      case ReportPeriod.custom:
        from = customFrom ?? state.from;
        to = customTo ?? state.to;
        break;
    }
    return state.copyWith(period: period, from: from, to: to);
  }
}

/// Reusable filter bar for the Reports screens: period preset chips, an
/// employee dropdown, and an hour-of-day range slider, with an explicit
/// Apply action. Designed to sit at the top of a report screen's body
/// (below the AppBar), replacing each screen's old ad-hoc filter row.
class ReportFilterBar extends StatefulWidget {
  const ReportFilterBar({
    super.key,
    required this.value,
    required this.onChanged,
    this.employees = const [],
    this.showEmployeeFilter = true,
    this.showHourFilter = true,
  });

  /// Current filter state (owned by the parent screen).
  final ReportFilterState value;

  /// Called with the new filter state when the user applies changes.
  final ValueChanged<ReportFilterState> onChanged;

  /// Employee options, typically from the report response's `cashiers`
  /// `FilterOption` list.
  final List<FilterOption> employees;

  final bool showEmployeeFilter;
  final bool showHourFilter;

  @override
  State<ReportFilterBar> createState() => _ReportFilterBarState();
}

class _ReportFilterBarState extends State<ReportFilterBar> {
  late ReportFilterState _local;

  static const _chipPeriods = [
    ReportPeriod.all,
    ReportPeriod.today,
    ReportPeriod.thisWeek,
    ReportPeriod.thisMonth,
    ReportPeriod.thisYear,
    ReportPeriod.custom,
  ];

  static const _chipLabels = {
    ReportPeriod.all: 'All',
    ReportPeriod.today: 'Day',
    ReportPeriod.thisWeek: 'Week',
    ReportPeriod.thisMonth: 'Month',
    ReportPeriod.thisYear: 'Year',
    ReportPeriod.custom: 'Custom',
  };

  @override
  void initState() {
    super.initState();
    _local = widget.value;
  }

  Future<void> _selectPeriod(ReportPeriod period) async {
    if (period == ReportPeriod.custom) {
      final range = await showDateRangePicker(
        context: context,
        firstDate: DateTime(2020),
        lastDate: DateTime.now(),
        initialDateRange: DateTimeRange(start: _local.from, end: _local.to),
      );
      if (range == null) return;
      setState(() {
        _local = ReportFilterState.resolvePeriod(
          _local,
          ReportPeriod.custom,
          customFrom: range.start,
          customTo: range.end,
        );
      });
      return;
    }
    setState(() {
      _local = ReportFilterState.resolvePeriod(_local, period);
    });
  }

  void _apply() {
    widget.onChanged(_local);
  }

  @override
  Widget build(BuildContext context) {
    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: PosTheme.dividerColor),
      ),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // ── Period chips ──
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: _chipPeriods.map((p) {
                final selected = _local.period == p;
                return ChoiceChip(
                  label: Text(_chipLabels[p]!),
                  selected: selected,
                  onSelected: (_) => _selectPeriod(p),
                  selectedColor: PosTheme.primaryGreenLight,
                  labelStyle: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: selected
                        ? PosTheme.primaryGreenDark
                        : PosTheme.textSecondary,
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 6),
            Text(
              '${_local.fromStr} — ${_local.toStr}',
              style: const TextStyle(fontSize: 12, color: PosTheme.textHint),
            ),

            // ── Employee dropdown ──
            if (widget.showEmployeeFilter) ...[
              const SizedBox(height: 10),
              Row(
                children: [
                  const Icon(Icons.person_outline,
                      size: 18, color: PosTheme.textHint),
                  const SizedBox(width: 8),
                  Expanded(
                    child: DropdownButtonHideUnderline(
                      child: DropdownButton<int?>(
                        isExpanded: true,
                        value: _local.employeeId,
                        hint: const Text('All Employees',
                            style: TextStyle(fontSize: 13)),
                        items: [
                          const DropdownMenuItem<int?>(
                            value: null,
                            child: Text('All Employees',
                                style: TextStyle(fontSize: 13)),
                          ),
                          ...widget.employees.map((e) => DropdownMenuItem<int?>(
                                value: int.tryParse(e.value),
                                child: Text(e.label,
                                    style: const TextStyle(fontSize: 13)),
                              )),
                        ],
                        onChanged: (value) {
                          setState(() {
                            _local = _local.copyWith(
                              employeeId: value,
                              clearEmployee: value == null,
                            );
                          });
                        },
                      ),
                    ),
                  ),
                ],
              ),
            ],

            // ── Hour range ──
            if (widget.showHourFilter) ...[
              const SizedBox(height: 4),
              Row(
                children: [
                  const Icon(Icons.schedule,
                      size: 18, color: PosTheme.textHint),
                  const SizedBox(width: 8),
                  Text(
                    'Hours: ${_local.fromHour}:00 – ${_local.toHour}:00',
                    style: const TextStyle(
                        fontSize: 12, color: PosTheme.textSecondary),
                  ),
                ],
              ),
              RangeSlider(
                min: 0,
                max: 23,
                divisions: 23,
                activeColor: PosTheme.primaryGreen,
                labels: RangeLabels(
                    '${_local.fromHour}:00', '${_local.toHour}:00'),
                values: RangeValues(
                  _local.fromHour.toDouble(),
                  _local.toHour.toDouble(),
                ),
                onChanged: (values) {
                  setState(() {
                    _local = _local.copyWith(
                      fromHour: values.start.round(),
                      toHour: values.end.round(),
                    );
                  });
                },
              ),
            ],

            const SizedBox(height: 4),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                icon: const Icon(Icons.filter_alt, size: 16),
                label: const Text('Apply'),
                onPressed: _apply,
                style: ElevatedButton.styleFrom(
                  backgroundColor: PosTheme.primaryGreen,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
