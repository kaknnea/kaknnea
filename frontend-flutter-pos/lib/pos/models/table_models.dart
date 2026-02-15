import 'package:flutter/material.dart';

class RestaurantTable {
  const RestaurantTable({
    required this.id,
    required this.tableNumber,
    required this.status,
    required this.capacity,
    required this.isActive,
    this.displayName,
    this.section,
    this.notes,
    this.createdAt,
    this.updatedAt,
  });

  factory RestaurantTable.fromJson(final Map<String, dynamic> json) =>
      RestaurantTable(
        id: json['id'] as int,
        tableNumber: json['tableNumber'] as String,
        displayName: json['displayName'] as String?,
        status: json['status'] as String? ?? 'AVAILABLE',
        capacity: json['capacity'] as int? ?? 4,
        section: json['section'] as String?,
        notes: json['notes'] as String?,
        isActive: json['isActive'] as bool? ?? true,
        createdAt: json['createdAt'] != null
            ? DateTime.parse(json['createdAt'] as String)
            : null,
        updatedAt: json['updatedAt'] != null
            ? DateTime.parse(json['updatedAt'] as String)
            : null,
      );
  final int id;
  final String tableNumber;
  final String? displayName;
  final String status;
  final int capacity;
  final String? section;
  final String? notes;
  final bool isActive;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'tableNumber': tableNumber,
        'displayName': displayName,
        'status': status,
        'capacity': capacity,
        'section': section,
        'notes': notes,
        'isActive': isActive,
        'createdAt': createdAt?.toIso8601String(),
        'updatedAt': updatedAt?.toIso8601String(),
      };

  String get displayText => displayName ?? tableNumber;

  bool get isAvailable => status == 'AVAILABLE';
  bool get isOccupied => status == 'OCCUPIED';
  bool get isReserved => status == 'RESERVED';

  Color get statusColor {
    switch (status) {
      case 'AVAILABLE':
        return Colors.green;
      case 'OCCUPIED':
        return Colors.red;
      case 'RESERVED':
        return Colors.orange;
      default:
        return Colors.grey;
    }
  }
}
