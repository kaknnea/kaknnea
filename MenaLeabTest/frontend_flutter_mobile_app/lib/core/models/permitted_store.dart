import 'package:equatable/equatable.dart';

/// A store the signed-in user has been explicitly granted, as returned by
/// `GET /api/users/me/stores` (`UserStoreDtos.PermittedStoreResponse`:
/// `{id, name, address}`, address nullable).
///
/// Being in this list is what the server will check again on every inventory
/// request; holding one here is UI context, never authorization.
class PermittedStore extends Equatable {
  const PermittedStore({required this.id, required this.name, this.address});

  /// Strict: a row that is not `{id: number, name: string}` is a malformed
  /// answer, and throws [FormatException] rather than being silently skipped.
  factory PermittedStore.fromJson(final Object? json) {
    if (json is! Map<String, dynamic>) {
      throw const FormatException('Store entry is not an object');
    }
    final id = json['id'];
    final name = json['name'];
    if (id is! num || name is! String) {
      throw const FormatException('Store entry has no id or name');
    }
    final address = json['address'];
    return PermittedStore(
      id: id.toInt(),
      name: name,
      address: address is String && address.trim().isNotEmpty ? address : null,
    );
  }

  final int id;
  final String name;
  final String? address;

  @override
  List<Object?> get props => <Object?>[id, name, address];
}
