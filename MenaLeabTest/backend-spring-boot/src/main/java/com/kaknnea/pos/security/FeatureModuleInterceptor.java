package com.kaknnea.pos.security;

import com.kaknnea.pos.service.FeatureModuleService;
import com.kaknnea.pos.util.RoleUtil;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Zero-execution HTTP gate for vendor-controlled licensed feature modules.
 *
 * <p>Runs BEFORE any controller or service method executes. When {@code SUPER_ADMIN} has switched a
 * module OFF, every non-{@code SUPER_ADMIN} request targeting that module's API prefix is rejected
 * immediately with {@code 403 MODULE_DISABLED} so zero controller, repository, or service code runs.
 */
@Component
public class FeatureModuleInterceptor implements HandlerInterceptor {

    private final FeatureModuleService featureModuleService;

    public FeatureModuleInterceptor(FeatureModuleService featureModuleService) {
        this.featureModuleService = featureModuleService;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws IOException {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        if (RoleUtil.hasRole(RoleConstants.SUPER_ADMIN)) {
            return true;
        }
        String module = moduleForPath(request.getRequestURI());
        if (module != null && !featureModuleService.isEnabled(module)) {
            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
            response.setContentType("application/json");
            response.getWriter().write(
                    "{\"code\":\"MODULE_DISABLED\",\"module\":\"" + module
                            + "\",\"message\":\"Feature module " + module + " is not enabled\"}");
            return false;
        }
        return true;
    }

    /** Maps an API request path to its owning licensed module, or {@code null} for Always-ON Core POS routes. */
    public static String moduleForPath(String uri) {
        if (uri == null) {
            return null;
        }
        // Purchasing (checked before generic inventory)
        if (uri.startsWith("/api/purchase-orders")
                || uri.startsWith("/api/purchase-returns")
                || uri.startsWith("/api/purchase-rfqs")
                || uri.startsWith("/api/purchasing")
                || uri.startsWith("/api/suppliers")
                || uri.startsWith("/api/supplier-catalog")
                || uri.startsWith("/api/supplier-invoices")
                || uri.startsWith("/api/supplier-payments")
                || uri.startsWith("/api/goods-receipts")
                || uri.startsWith("/api/daily-purchases")
                || uri.startsWith("/api/purchases")
                || uri.startsWith("/api/reports/purchase-cost")) {
            return FeatureModuleService.PURCHASING;
        }
        // Inventory
        if (uri.startsWith("/api/inventory")
                || uri.startsWith("/api/reports/stock-movements")
                || uri.startsWith("/api/reports/inventory")) {
            return FeatureModuleService.INVENTORY;
        }
        // Finance
        if (uri.startsWith("/api/expenses")
                || uri.startsWith("/api/expense-categories")
                || uri.startsWith("/api/other-income")
                || uri.startsWith("/api/income-categories")
                || uri.startsWith("/api/finance")
                || uri.startsWith("/api/owner/eod")
                || uri.startsWith("/api/reports/profit-loss")
                || uri.startsWith("/api/reports/income")
                || uri.startsWith("/api/reports/cogs")
                || uri.startsWith("/api/reports/finance")) {
            return FeatureModuleService.FINANCE;
        }
        // Customers & Loyalty
        if (uri.startsWith("/api/customers")
                || uri.startsWith("/api/loyalty")
                || uri.startsWith("/api/recurring-invoices")) {
            return FeatureModuleService.CUSTOMERS_LOYALTY;
        }
        // HR & Employees (decoupled from /api/users & /api/roles)
        if (uri.startsWith("/api/employees")
                || uri.startsWith("/api/employee-expenses")
                || uri.startsWith("/api/employee-advances")
                || uri.startsWith("/api/payroll-runs")
                || uri.startsWith("/api/departments")
                || uri.startsWith("/api/positions")) {
            return FeatureModuleService.HR_EMPLOYEES;
        }
        // Kitchen Display
        if (uri.startsWith("/api/pos/kitchen-tickets")) {
            return FeatureModuleService.KITCHEN_DISPLAY;
        }
        // Dining Tables, Reservations, Held Tickets & Waiter
        if (uri.startsWith("/api/tables")
                || uri.startsWith("/api/pos/reservations")
                || uri.startsWith("/api/pos/dining-sessions")
                || uri.startsWith("/api/pos/open-tickets")
                || uri.startsWith("/api/pos/held-tickets")
                || uri.startsWith("/api/pos/waiter-orders")
                || uri.startsWith("/api/predefined-tickets")
                || uri.startsWith("/api/waiter")) {
            return FeatureModuleService.DINING_WAITER;
        }
        // Public QR Menu
        if (uri.startsWith("/api/public/qr")) {
            return FeatureModuleService.QR_MENU;
        }
        // Client Activity Audit Logs (vendor-controlled; /api/platform/audit-logs stays SUPER_ADMIN always-ON)
        if ((uri.startsWith("/api/audit-logs") && !uri.equals("/api/audit-logs/client-event"))
                || uri.startsWith("/api/reports/audit")) {
            return FeatureModuleService.AUDIT_LOGS;
        }
        return null;
    }
}
