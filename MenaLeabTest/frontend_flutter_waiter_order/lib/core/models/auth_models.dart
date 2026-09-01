import 'package:equatable/equatable.dart';

/// Auth models — same shape as `frontend-flutter-pos/lib/core/models/
/// auth_models.dart` (this app authenticates against the same
/// `/api/auth/login` endpoint on backend-spring-boot). JSON (de)serialization
/// is hand-written here rather than `json_serializable`-generated, since a
/// foundation-only app doesn't need the build_runner codegen step for three
/// small models.
class User extends Equatable {
  const User({
    required this.id,
    required this.email,
    required this.fullName,
    required this.roles,
    this.permissions,
  });

  factory User.fromJson(final Map<String, dynamic> json) => User(
        id: json['id'] as int,
        email: json['email'] as String,
        fullName: json['fullName'] as String,
        roles: (json['roles'] as List<dynamic>).cast<String>(),
        permissions: (json['permissions'] as List<dynamic>?)?.cast<String>(),
      );

  final int id;
  final String email;
  final String fullName;
  final List<String> roles;
  final List<String>? permissions;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'email': email,
        'fullName': fullName,
        'roles': roles,
        'permissions': permissions,
      };

  @override
  List<Object?> get props => <Object?>[id, email, fullName, roles, permissions];
}

class AuthResponse extends Equatable {
  const AuthResponse({required this.token, required this.user});

  factory AuthResponse.fromJson(final Map<String, dynamic> json) =>
      AuthResponse(
        token: json['token'] as String,
        user: User.fromJson(json['user'] as Map<String, dynamic>),
      );

  final String token;
  final User user;

  Map<String, dynamic> toJson() =>
      <String, dynamic>{'token': token, 'user': user.toJson()};

  @override
  List<Object> get props => <Object>[token, user];
}

class LoginRequest extends Equatable {
  const LoginRequest({
    required this.email,
    required this.password,
    this.terminalId,
  });

  final String email;
  final String password;
  final String? terminalId;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'email': email,
        'password': password,
        if (terminalId != null) 'terminalId': terminalId,
      };

  @override
  List<Object?> get props => <Object?>[email, password, terminalId];
}
