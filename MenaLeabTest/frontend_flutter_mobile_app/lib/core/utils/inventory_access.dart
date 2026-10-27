import '../models/auth_models.dart';
import 'permissions.dart';

/// May this user press a sensitive Inventory button? (level 3 of the Inventory permissions)
///
/// Each action has its own permission (`INV_<SCREEN>_<ACTION>`). The few older permissions the server's guards still list next to it
/// (`TRANSFER_MANAGE`, `INVENTORY_ADJUST`, `SUPPLIER_MANAGE`) stay accepted. The server decides every request; this only decides what is offered.
class InventoryAccess {
  const InventoryAccess._();

  static const String purchasesCreate = 'INV_PURCHASES_CREATE';
  static const String purchasesApprove = 'INV_PURCHASES_APPROVE';
  static const String purchasesCancel = 'INV_PURCHASES_CANCEL';
  static const String purchasesReceive = 'INV_PURCHASES_RECEIVE';
  static const String purchasesReturn = 'INV_PURCHASES_RETURN';
  static const String transfersCreate = 'INV_TRANSFERS_CREATE';
  static const String transfersComplete = 'INV_TRANSFERS_COMPLETE';
  static const String transfersCancel = 'INV_TRANSFERS_CANCEL';
  static const String adjustmentsCreate = 'INV_ADJUSTMENTS_CREATE';
  static const String adjustmentsStockIn = 'INV_ADJUSTMENTS_STOCK_IN';
  static const String adjustmentsConvert = 'INV_ADJUSTMENTS_CONVERT';
  static const String countsStart = 'INV_COUNTS_START';
  static const String countsEnter = 'INV_COUNTS_ENTER';
  static const String countsPost = 'INV_COUNTS_POST';
  static const String productionRecipeManage = 'INV_PRODUCTION_RECIPE_MANAGE';
  static const String productionCreate = 'INV_PRODUCTION_CREATE';
  static const String productionStart = 'INV_PRODUCTION_START';
  static const String productionComplete = 'INV_PRODUCTION_COMPLETE';
  static const String productionCancel = 'INV_PRODUCTION_CANCEL';
  static const String suppliersManage = 'INV_SUPPLIERS_MANAGE';
  static const String suppliersDelete = 'INV_SUPPLIERS_DELETE';
  static const String dailyPurchaseManage = 'INV_DAILY_PURCHASE_MANAGE';
  static const String dailyPurchaseDelete = 'INV_DAILY_PURCHASE_DELETE';

  /// action -> the older permissions the backend still accepts for the same endpoint (an action not listed takes only its own).
  static const Map<String, List<String>> legacy = <String, List<String>>{
    transfersCreate: ['TRANSFER_MANAGE'],
    transfersComplete: ['TRANSFER_MANAGE'],
    transfersCancel: ['TRANSFER_MANAGE'],
    adjustmentsCreate: ['INVENTORY_ADJUST'],
    suppliersManage: ['SUPPLIER_MANAGE'],
    suppliersDelete: ['SUPPLIER_MANAGE'],
  };

  /// True when [user] holds [action] or an older permission the server still accepts for it.
  static bool can(final User? user, final String action) =>
      Permissions.hasAny(user, <String>[action, ...?legacy[action]]);
}
