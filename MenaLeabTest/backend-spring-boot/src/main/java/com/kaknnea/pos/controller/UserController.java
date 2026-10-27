package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.UserDtos;
import com.kaknnea.pos.dto.UserStoreDtos;
import com.kaknnea.pos.service.UserService;
import com.kaknnea.pos.service.UserStoreService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {
    private final UserService userService;
    private final UserStoreService userStoreService;

    public UserController(UserService userService, UserStoreService userStoreService) {
        this.userService = userService;
        this.userStoreService = userStoreService;
    }

    // Every guard answers to its V198 granular permission.
    // The user list is also read by the purchasing screens (a buyer picker), so the purchase / supplier permissions - the new INV_* ones too - read it.
    private static final String READ = "hasAnyAuthority('PERM_USERS_VIEW', 'PERM_INV_PURCHASES_VIEW', 'PERM_INV_SUPPLIERS_VIEW', 'PERM_SUPPLIER_MANAGE')";
    private static final String CREATE = "hasAnyAuthority('PERM_USERS_CREATE')";
    private static final String STATUS = "hasAnyAuthority('PERM_USERS_STATUS_MANAGE')";
    private static final String ROLE_ASSIGN = "hasAuthority('PERM_USERS_ROLE_ASSIGN')";
    private static final String PERMISSIONS = "hasAnyAuthority('PERM_USERS_PERMISSIONS_MANAGE')";
    private static final String STORES = "hasAnyAuthority('PERM_USERS_STORES_MANAGE')";
    /** The role picker of the account form and of the change-role dialog. */
    private static final String ASSIGNABLE_ROLES = "hasAnyAuthority('PERM_USERS_CREATE', 'PERM_USERS_ROLE_ASSIGN')";

    @GetMapping
    @PreAuthorize(READ)
    public List<UserDtos.UserResponse> list() {
        return userService.list();
    }

    /** The role names the caller may give to a user (see UserService#listAssignableRoleNames); needs only user management. */
    @GetMapping("/assignable-roles")
    @PreAuthorize(ASSIGNABLE_ROLES)
    public List<String> assignableRoles() {
        return userService.listAssignableRoleNames();
    }

    @PostMapping
    @PreAuthorize(CREATE)
    public UserDtos.UserResponse create(@Valid @RequestBody UserDtos.UserCreateRequest request) {
        return userService.create(request);
    }

    @GetMapping("/{id}/permissions")
    @PreAuthorize(PERMISSIONS)
    public UserDtos.UserPermissionsResponse permissionsOf(@PathVariable Long id) {
        return userService.getPermissions(id);
    }

    /** Sets the user's extra permissions. A non-king caller may only add or remove permissions they hold (403 otherwise). */
    @PutMapping("/{id}/permissions")
    @PreAuthorize(PERMISSIONS)
    public UserDtos.UserPermissionsResponse setPermissions(@PathVariable Long id, @RequestBody UserDtos.UserPermissionsRequest request) {
        return userService.setPermissions(id, request);
    }

    @PutMapping("/{id}/status")
    @PreAuthorize(STATUS)
    public UserDtos.UserResponse setStatus(@PathVariable Long id, @RequestBody UserDtos.UserStatusRequest request) {
        return userService.setStatus(id, request.isActive());
    }

    /** One role per user. Needs both rights: managing users and managing roles. Audited; see UserService#setRoles. */
    @PutMapping("/{id}/roles")
    @PreAuthorize(ROLE_ASSIGN)
    public UserDtos.UserResponse setRoles(@PathVariable Long id, @RequestBody UserDtos.UserRolesRequest request) {
        return userService.setRoles(id, request);
    }

    /**
     * The stores the caller may use from an unbound client (Mobile). Resolved from the authenticated user only; it is
     * not a list of all stores, and an empty list is a normal answer.
     */
    @GetMapping("/me/stores")
    @PreAuthorize("isAuthenticated()")
    public List<UserStoreDtos.PermittedStoreResponse> myStores() {
        return userStoreService.listMine();
    }

    @GetMapping("/{id}/stores")
    @PreAuthorize(STORES)
    public List<UserStoreDtos.MembershipResponse> storesOf(@PathVariable Long id) {
        return userStoreService.listFor(id);
    }

    @PutMapping("/{id}/stores/{storeId}")
    @PreAuthorize(STORES)
    public UserStoreDtos.MembershipResponse grantStore(@PathVariable Long id, @PathVariable Long storeId) {
        return userStoreService.grant(id, storeId);
    }

    @DeleteMapping("/{id}/stores/{storeId}")
    @PreAuthorize(STORES)
    public void revokeStore(@PathVariable Long id, @PathVariable Long storeId) {
        userStoreService.revoke(id, storeId);
    }
}
