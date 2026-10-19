package com.kaknnea.pos.service;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** The roles-release policy settings (system_settings). Read on every use: they are rarely read and must switch at once. */
@Service
public class SecurityPolicyService {

    public enum Mode { AUDIT, ENFORCE }

    public static final String KEY_MODE = "security.enforcement_mode";
    public static final String KEY_DISCOUNT_LIMIT = "security.discount_limit_percent";
    public static final String KEY_CASH_LIMIT = "security.cash_event_limit";
    public static final String KEY_APPROVAL_TTL = "security.approval_ttl_seconds";

    private final JdbcTemplate jdbc;

    public SecurityPolicyService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private String setting(String key) {
        List<String> v = jdbc.queryForList("select setting_value from system_settings where setting_key = ?", String.class, key);
        return v.isEmpty() ? null : v.get(0);
    }

    /** AUDIT unless the setting says ENFORCE exactly: a missing or odd value never turns enforcement on by accident. */
    public Mode mode() {
        return "ENFORCE".equalsIgnoreCase(setting(KEY_MODE)) ? Mode.ENFORCE : Mode.AUDIT;
    }

    /** Percent a till user may discount without approval: the store setting (business_settings), else the V169 key, else 10. */
    public BigDecimal discountLimitPercent() {
        return storeLimit("discount_limit_percent", decimal(KEY_DISCOUNT_LIMIT, new BigDecimal("10")));
    }

    /** Cash-out above this needs approval; in the store's currency (business_settings.currency). Else the V169 key, else 100. */
    public BigDecimal cashEventLimit() {
        return storeLimit("cash_out_limit", decimal(KEY_CASH_LIMIT, new BigDecimal("100")));
    }

    /** A holder of POS_REFUND refunds CASH up to this amount without a second person (business_settings.refund_approval_limit; 50 if unreadable). */
    public BigDecimal refundApprovalLimit() {
        return storeLimit("refund_approval_limit", new BigDecimal("50"));
    }

    private BigDecimal storeLimit(String column, BigDecimal fallback) {
        try {
            List<BigDecimal> v = jdbc.queryForList("select " + column + " from business_settings order by id limit 1", BigDecimal.class);
            return v.isEmpty() || v.get(0) == null ? fallback : v.get(0);
        } catch (RuntimeException e) {
            return fallback;
        }
    }

    public int approvalTtlSeconds() {
        try {
            return Math.max(30, Math.min(900, Integer.parseInt(setting(KEY_APPROVAL_TTL).trim())));
        } catch (RuntimeException e) {
            return 120;
        }
    }

    private BigDecimal decimal(String key, BigDecimal fallback) {
        try {
            BigDecimal v = new BigDecimal(setting(key).trim());
            return v.signum() < 0 ? fallback : v;
        } catch (RuntimeException e) {
            return fallback;
        }
    }
}
