package com.kaknnea.pos.testsupport;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * What the seeded roles hold after the roles release (V164-V170), for tests that inject authorities by hand. Since that release
 * a role NAME opens nothing by itself; the permissions do. {@link #expand} turns "ROLE_MANAGER" into the manager's real
 * permissions (as login would), and treats a bare PERM_POS_SALE as the till user the seed defines (payments, shift open and
 * close, cash events, manual discount). RolesPermissionsMigrationsIntegrationTest proves these sets equal the database.
 */
public final class TestAuthorities {

    private TestAuthorities() {}

    public static final Map<String, List<String>> SEEDED = Map.of(
            "CASHIER", List.of("CASH_EVENT", "CUSTOMER_MANAGE", "CUSTOMER_VIEW", "DINING_SESSION_MANAGE", "DINING_SESSION_VIEW",
                    "DISCOUNT_APPLY", "KITCHEN_OPERATE", "PAYMENT_PROCESS", "POS_SALE", "RESERVATION_MANAGE", "RESERVATION_VIEW",
                    "SHIFT_CLOSE", "SHIFT_OPEN"),
            "MANAGER", List.of("CASH_EVENT", "COST_VIEW", "CUSTOMER_CREDIT_MANAGE", "CUSTOMER_MANAGE", "CUSTOMER_VIEW",
                    "DINING_SESSION_MANAGE", "DINING_SESSION_VIEW", "DISCOUNT_APPLY", "DISCOUNT_MANAGE", "DISCOUNT_OVER_LIMIT",
                    "EMPLOYEE_MANAGE", "EMPLOYEE_VIEW", "EXPENSE_MANAGE", "EXPENSE_VIEW", "HELD_TICKET_RELEASE", "INVENTORY_ADJUST",
                    "INVENTORY_MANAGE", "KITCHEN_OPERATE", "LOYALTY_MANAGE", "MODIFIER_MANAGE", "ORDER_AUDIT_VIEW", "PAYMENT_PROCESS",
                    "PAYROLL_VIEW", "PERM_CATEGORY_MANAGE", "POS_REFUND", "POS_SALE", "PRICE_OVERRIDE", "PRODUCT_MANAGE",
                    "PURCHASE_MANAGE", "REPORT_VIEW", "REPORTS_VIEW", "RESERVATION_MANAGE", "RESERVATION_VIEW", "SHIFT_CLOSE",
                    "SHIFT_MANAGE", "SHIFT_OPEN", "SUPPLIER_MANAGE", "TABLE_MANAGE", "TRANSFER_MANAGE", "VOID_SALE"),
            "ACCOUNTANT", List.of("COST_VIEW", "CUSTOMER_CREDIT_MANAGE", "CUSTOMER_VIEW", "EMPLOYEE_VIEW", "EXPENSE_APPROVE",
                    "EXPENSE_MANAGE", "EXPENSE_VIEW", "PAYROLL_MANAGE", "PAYROLL_VIEW", "REPORT_VIEW", "REPORTS_VIEW"),
            "SYSTEM_ADMIN", List.of("ROLE_MANAGE", "SETTINGS_MANAGE", "STORE_MANAGE", "USERS_MANAGE"));

    private static final List<String> TILL = List.of("PAYMENT_PROCESS", "SHIFT_OPEN", "SHIFT_CLOSE", "CASH_EVENT", "DISCOUNT_APPLY");

    private static String perm(String name) {
        return name.startsWith("PERM_") ? name : "PERM_" + name;
    }

    public static String[] expand(String... authorities) {
        Set<String> out = new LinkedHashSet<>();
        for (String a : authorities) {
            out.add(a);
            if (a.startsWith("ROLE_") && SEEDED.containsKey(a.substring(5))) {
                SEEDED.get(a.substring(5)).forEach(p -> out.add(perm(p)));
            }
            if ("PERM_POS_SALE".equals(a)) {
                TILL.forEach(p -> out.add(perm(p)));
            }
        }
        return out.toArray(new String[0]);
    }
}
