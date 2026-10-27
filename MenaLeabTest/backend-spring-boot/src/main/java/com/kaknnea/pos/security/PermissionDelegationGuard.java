package com.kaknnea.pos.security;

import com.kaknnea.pos.util.RoleUtil;
import com.kaknnea.pos.util.SecurityUtil;
import java.util.Collection;
import java.util.Set;
import java.util.TreeSet;
import com.kaknnea.pos.exception.ActionForbiddenException;
import org.springframework.stereotype.Component;

/**
 * The subset rule of permission delegation: a caller may hand out only permissions they hold themselves. An OWNER or SYSTEM_ADMIN (a
 * "king") is exempt. Everything that gives, or takes away, a permission - a role assignment, a role edit, a per-user grant - goes
 * through {@link #requireMayGrant}, so the rule lives in one place.
 */
@Component
public class PermissionDelegationGuard {
    public static final String MESSAGE = "You cannot grant permissions you do not possess";

    private final AuthorityService authorityService;

    public PermissionDelegationGuard(AuthorityService authorityService) {
        this.authorityService = authorityService;
    }

    public boolean callerIsKing() {
        return RoleConstants.PROTECTED_ROLES.stream().anyMatch(RoleUtil::hasRole);
    }

    /** What the caller may hand out: every permission for a king, otherwise exactly the permissions they hold (names without PERM_). */
    public Set<String> grantable() {
        if (callerIsKing()) {
            return authorityService.allPermissionNames();
        }
        String me = SecurityUtil.currentUsername();
        return me == null ? Set.of() : authorityService.snapshot(me).permissions();
    }

    /** @throws ActionForbiddenException (403) when {@code requested} contains a permission the caller does not hold. */
    public void requireMayGrant(Collection<String> requested) {
        if (requested == null || requested.isEmpty() || callerIsKing()) {
            return;
        }
        requireSubset(grantable(), requested);
    }

    /** The pure rule, for tests: every name in {@code requested} must be in {@code held}. */
    public static void requireSubset(Set<String> held, Collection<String> requested) {
        Set<String> heldNames = new TreeSet<>();
        held.forEach(p -> heldNames.add(strip(p)));
        for (String p : requested) {
            if (!heldNames.contains(strip(p))) {
                throw new ActionForbiddenException(MESSAGE);
            }
        }
    }

    private static String strip(String p) {
        return p.startsWith("PERM_") ? p.substring(5) : p;
    }
}
