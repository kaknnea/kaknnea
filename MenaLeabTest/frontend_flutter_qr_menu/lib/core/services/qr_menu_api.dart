import '../config/app_config.dart';
import '../models/category.dart';
import '../models/order.dart';
import '../models/product.dart';
import '../models/table_info.dart';
import 'api_service.dart';

/// Typed client for the public `/api/public/qr/**` endpoints — see
/// `backend-spring-boot/.../controller/QrMenuController.java` for the
/// authoritative contract. No auth token is ever sent; these endpoints are
/// intentionally unauthenticated (permitAll) and re-validate everything
/// server-side.
class QrMenuApi {
  QrMenuApi(this._api);

  final ApiService _api;

  static const String _base = AppConfig.qrApiBasePath;

  Future<TableInfo> getTable(String token) => _api.get<TableInfo>(
    '$_base/tables/$token',
    fromJson: (data) => TableInfo.fromJson(data as Map<String, dynamic>),
  );

  Future<List<Category>> getCategories() => _api.get<List<Category>>(
    '$_base/categories',
    fromJson: (data) => (data as List<dynamic>)
        .map((dynamic e) => Category.fromJson(e as Map<String, dynamic>))
        .toList(),
  );

  Future<List<Product>> getProducts() => _api.get<List<Product>>(
    '$_base/products',
    fromJson: (data) => (data as List<dynamic>)
        .map((dynamic e) => Product.fromJson(e as Map<String, dynamic>))
        .toList(),
  );

  Future<OrderConfirmation> submitOrder({
    required String tableToken,
    required String roundId,
    required List<Map<String, dynamic>> items,
  }) => _api.post<OrderConfirmation>(
    '$_base/orders',
    data: <String, dynamic>{
      'tableToken': tableToken,
      'roundId': roundId,
      'items': items,
    },
    fromJson: (data) =>
        OrderConfirmation.fromJson(data as Map<String, dynamic>),
  );

  Future<OrderStatusInfo> getOrderStatus({
    required int saleId,
    required String token,
  }) => _api.get<OrderStatusInfo>(
    '$_base/orders/$saleId',
    queryParameters: <String, dynamic>{'token': token},
    fromJson: (data) => OrderStatusInfo.fromJson(data as Map<String, dynamic>),
  );
}
