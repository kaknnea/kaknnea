# Frontend Flutter POS

A Flutter-based Point of Sale (POS) system that replicates the functionality of the Angular-based KAKNNEA POS system.

## Features

- **Authentication**: JWT-based login system
- **Product Management**: Browse products by categories, search functionality
- **Cart Management**: Add/remove items, quantity management, notes
- **Payment Processing**: Multiple payment methods (Cash, KHQR, Card, Bank Transfer)
- **Offline-First**: Local storage with IndexedDB equivalent using sqflite
- **Category Management**: Filter products by categories
- **Order Management**: Create and manage orders
- **Responsive Design**: Works on tablets and desktops

## Architecture

### State Management

- **Riverpod**: For reactive state management
- **StateNotifier**: For complex state logic

### Data Layer

- **API Service**: HTTP client for backend communication
- **Local Storage**: SharedPreferences for auth, sqflite for offline data
- **Services**: Business logic separation

### UI Layer

- **Material Design 3**: Modern Flutter UI components
- **Custom Widgets**: Reusable POS-specific components
- **Responsive Layout**: Adaptive for different screen sizes

## Project Structure

```
lib/
├── core/                    # Core functionality
│   ├── config/             # App configuration
│   ├── models/             # Shared data models
│   ├── providers/          # Global providers
│   └── services/           # Core services
├── features/               # Feature modules
│   └── auth/               # Authentication
├── pos/                    # POS functionality
│   ├── models/             # POS data models
│   ├── providers/          # POS state management
│   ├── services/           # POS business logic
│   ├── screens/            # POS screens
│   └── widgets/            # POS UI components
└── main.dart               # App entry point
```

## Backend Integration

This Flutter app integrates with the existing Spring Boot backend:

- **Base URL**: `http://localhost:8080/api`
- **Authentication**: JWT tokens stored in SharedPreferences
- **API Endpoints**: Products, categories, orders, payments, etc.

## Setup Instructions

1. **Prerequisites**:
   - Flutter SDK (3.0+)
   - Dart SDK
   - Android Studio / VS Code with Flutter extensions

2. **Clone and Setup**:

   ```bash
   git clone <repository-url>
   cd frontend-flutter-pos
   flutter pub get
   ```

3. **Backend Setup**:
   - Ensure the Spring Boot backend is running on `localhost:8080`
   - Update `lib/core/config/app_config.dart` if needed

4. **Run the App**:
   ```bash
   flutter run
   ```

## Key Components

### Authentication

- Login screen with email/password
- JWT token management
- Auto-logout on token expiry

### POS Screen

- Product grid with category filtering
- Search functionality
- Cart panel with item management
- Payment modal with multiple payment methods

### Services

- **ApiService**: HTTP client with Dio
- **AuthService**: Authentication logic
- **ProductService**: Product data management
- **CartService**: Cart operations

### Models

- **User**: Authentication user data
- **Product**: Product information
- **Category**: Product categories
- **CartItem**: Shopping cart items
- **Order**: Order data structure

## Development

### Code Generation

```bash
flutter pub run build_runner build
```

### Testing

```bash
flutter test
```

### Linting

```bash
flutter analyze
```

## Backend Compatibility

This Flutter app is designed to work with the existing KAKNNEA POS backend:

- All API endpoints are compatible
- Data models match backend DTOs
- Authentication flow matches existing implementation
- Supports all POS features from the Angular version

## Demo Users

- **Owner**: `owner@kaknnea.local` / `Password123!`
- **Manager**: `manager@kaknnea.local` / `Password123!`
- **Cashier**: `cashier@kaknnea.local` / `Password123!`

## Contributing

1. Follow Flutter best practices
2. Use Riverpod for state management
3. Write tests for new features
4. Update documentation

## License

Same as the original KAKNNEA POS project.
