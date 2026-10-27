package com.kaknnea.pos.security;

import java.util.Set;

/**
 * The role names the SAFETY rules around accounts and roles are written for (nobody but an owner touches an owner or a system administrator,
 * the OWNER role cannot be edited, the last active owner stays). They protect people and roles; they are not how a screen or an endpoint is
 * opened - that is always a permission.
 */
public final class RoleConstants {
    private RoleConstants() {}

    public static final String OWNER = "OWNER";
    public static final String SYSTEM_ADMIN = "SYSTEM_ADMIN";

    /** Accounts and roles only an OWNER may create, assign, change or edit. */
    public static final Set<String> PROTECTED_ROLES = Set.of(OWNER, SYSTEM_ADMIN);

    /** Roles nobody may edit (the OWNER holds every permission structurally). */
    public static final Set<String> LOCKED_ROLES = Set.of(OWNER);
}
