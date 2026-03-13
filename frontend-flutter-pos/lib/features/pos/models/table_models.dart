/// Represents a paginated response for restaurant tables.
class TablePage {
  /// List of tables in the current page.
  final List<RestaurantTable> content;

  /// Current page number.
  final int number;

  /// Page size.
  final int size;

  /// Total number of elements.
  final int totalElements;

  /// Total number of pages.
  final int totalPages;

  TablePage({
    required this.content,
    required this.number,
    required this.size,
    required this.totalElements,
    required this.totalPages,
  });

  /// Creates a TablePage from JSON.
  factory TablePage.fromJson(Map<String, dynamic> json) => TablePage(
        content: (json['content'] as List<dynamic>)
            .map((e) => RestaurantTable.fromJson(e as Map<String, dynamic>))
            .toList(),
        number: json['number'] as int,
        size: json['size'] as int,
        totalElements: json['totalElements'] as int,
        totalPages: json['totalPages'] as int,
      );

  /// Converts TablePage to JSON.
  Map<String, dynamic> toJson() => {
        'content': content.map((e) => e.toJson()).toList(),
        'number': number,
        'size': size,
        'totalElements': totalElements,
        'totalPages': totalPages,
      };

  /// Sample data for testing.
  static TablePage sample() => TablePage(
        content: [RestaurantTable.sample()],
        number: 0,
        size: 1,
        totalElements: 1,
        totalPages: 1,
      );
}

/// Statistics for tables in the restaurant.
class TableStats {
  final int totalTables;
  final int activeTables;
  final int availableTables;
  final int occupiedTables;
  final int reservedTables;

  const TableStats({
    required this.totalTables,
    required this.activeTables,
    required this.availableTables,
    required this.occupiedTables,
    required this.reservedTables,
  });

  /// Creates TableStats from JSON.
  factory TableStats.fromJson(Map<String, dynamic> json) => TableStats(
        totalTables: json['totalTables'] as int,
        activeTables: json['activeTables'] as int,
        availableTables: json['availableTables'] as int,
        occupiedTables: json['occupiedTables'] as int,
        reservedTables: json['reservedTables'] as int,
      );

  /// Converts TableStats to JSON.
  Map<String, dynamic> toJson() => {
        'totalTables': totalTables,
        'activeTables': activeTables,
        'availableTables': availableTables,
        'occupiedTables': occupiedTables,
        'reservedTables': reservedTables,
      };

  /// Sample data for testing.
  static TableStats sample() => TableStats(
        totalTables: 10,
        activeTables: 8,
        availableTables: 5,
        occupiedTables: 3,
        reservedTables: 2,
      );
}

/// Represents a restaurant table.
class RestaurantTable {
  /// Display text for the table.
  String get displayText => displayName;
  final int id;
  final String tableNumber;
  final String displayName;
  final String status;
  final int capacity;
  final bool isActive;
  final DateTime createdAt;
  final DateTime updatedAt;
  final String? section;

  RestaurantTable({
    required this.id,
    required this.tableNumber,
    required this.displayName,
    required this.status,
    required this.capacity,
    required this.isActive,
    required this.createdAt,
    required this.updatedAt,
    this.section,
  });

  /// Helper to copy with minimal fields; used when only tableName is known.
  RestaurantTable copyWith({
    int? id,
    String? tableNumber,
    String? displayName,
    String? status,
    int? capacity,
    bool? isActive,
    DateTime? createdAt,
    DateTime? updatedAt,
    String? section,
  }) {
    return RestaurantTable(
      id: id ?? this.id,
      tableNumber: tableNumber ?? this.tableNumber,
      displayName: displayName ?? this.displayName,
      status: status ?? this.status,
      capacity: capacity ?? this.capacity,
      isActive: isActive ?? this.isActive,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      section: section ?? this.section,
    );
  }

  /// Creates RestaurantTable from JSON.
  factory RestaurantTable.fromJson(Map<String, dynamic> json) =>
      RestaurantTable(
        id: json['id'] as int,
        tableNumber: json['tableNumber'] as String,
        displayName: json['displayName'] as String,
        status: json['status'] as String,
        capacity: json['capacity'] as int,
        isActive: json['isActive'] as bool,
        createdAt: DateTime.parse(json['createdAt'] as String),
        updatedAt: DateTime.parse(json['updatedAt'] as String),
        section: json['section'] as String?,
      );

  /// Converts RestaurantTable to JSON.
  Map<String, dynamic> toJson() => {
        'id': id,
        'tableNumber': tableNumber,
        'displayName': displayName,
        'status': status,
        'capacity': capacity,
        'isActive': isActive,
        'createdAt': createdAt.toIso8601String(),
        'updatedAt': updatedAt.toIso8601String(),
        'section': section,
      };

  /// Sample data for testing.
  static RestaurantTable sample() => RestaurantTable(
        id: 1,
        tableNumber: 'A1',
        displayName: 'Table A1',
        status: 'available',
        capacity: 4,
        isActive: true,
        createdAt: DateTime.now(),
        updatedAt: DateTime.now(),
        section: 'Main',
      );
}
