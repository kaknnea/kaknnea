package com.kaknnea.pos.security;

import com.kaknnea.pos.domain.Register;
import com.kaknnea.pos.domain.Store;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.domain.User;
import com.kaknnea.pos.repository.RegisterRepository;
import com.kaknnea.pos.repository.StoreRepository;
import com.kaknnea.pos.repository.UserRepository;
import com.kaknnea.pos.repository.UserStoreRepository;
import com.kaknnea.pos.service.ShiftResolver;
import com.kaknnea.pos.util.RoleUtil;
import com.kaknnea.pos.util.SecurityUtil;
import java.util.HashSet;
import java.util.Set;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The authorization boundary for store-scoped inventory: a {@code storeId} sent by a client is a REQUEST, never
 * proof that the caller may use that store.
 *
 * <p>The caller's trusted store is the store of the register its device is bound to
 * (device -> register -> store; the device comes from the terminal id signed into the login token, see
 * {@link DeviceContextFilter}). A request is allowed only when it names exactly that store. Everything else is
 * refused with 403 and nothing is read or written:
 * <ul>
 *   <li>a caller without a bound, active device - there is no user-to-store membership yet, so nothing proves which
 *       store such a caller may use (an {@code X-Register-Id} header is not proof either);</li>
 *   <li>a bound device naming another store.</li>
 * </ul>
 * There is no "store 1" and no "first store" fallback anywhere in here. A missing store id is a 400, except where a caller
 * explicitly goes through {@link #resolveStoreId}: that accepts a missing id only when the caller has exactly ONE permitted
 * store (older clients that never sent a store id), and never picks one of several.
 */
@Service
public class StoreAccessService {

    private final StoreRepository storeRepository;
    private final RegisterRepository registerRepository;
    private final UserRepository userRepository;
    private final UserStoreRepository userStoreRepository;

    public StoreAccessService(StoreRepository storeRepository, RegisterRepository registerRepository,
                              UserRepository userRepository, UserStoreRepository userStoreRepository) {
        this.storeRepository = storeRepository;
        this.registerRepository = registerRepository;
        this.userRepository = userRepository;
        this.userStoreRepository = userStoreRepository;
    }

    /**
     * Checks that the current caller may operate on {@code storeId} and returns that store.
     *
     * <p>Authorization is decided before existence, so a caller cannot use the difference between "unknown store" and
     * "not yours" to probe which store ids exist.
     */
    @Transactional(readOnly = true)
    public Store requireStoreAccess(Long storeId) {
        if (storeId == null) {
            throw new ApiException("Store is required");
        }
        if (ShiftResolver.boundRegisterId() != null) {
            // Bound POS device: only its register's store, exactly as before. Membership is not consulted.
            Long trusted = trustedStoreId();
            if (trusted == null || !trusted.equals(storeId)) {
                throw new AccessDeniedException("Not authorized for this store");
            }
        } else if (!hasActiveMembership(storeId)) {
            throw new AccessDeniedException("Not authorized for this store");
        }
        return storeRepository.findById(storeId).orElseThrow(() -> new ApiException("Store not found"));
    }

    /**
     * The store id to use for a request: the one the client sent, or, when it sent none, the caller's single permitted
     * store (a bound device's register store, or the only ACTIVE membership). With none or several permitted stores the
     * answer is a 400 that says so - a store is never guessed. The result still has to pass {@link #requireStoreAccess}.
     */
    @Transactional(readOnly = true)
    public Long resolveStoreId(Long requestedStoreId) {
        if (requestedStoreId != null) {
            return requestedStoreId;
        }
        Set<Long> permitted = permittedStoreIds();
        if (permitted.size() == 1) {
            return permitted.iterator().next();
        }
        if (permitted.isEmpty()) {
            throw new ApiException("Store is required: send storeId (this user has no assigned store)");
        }
        throw new ApiException("Store is required: this user has several stores, send storeId");
    }

    /**
     * The one entry point for a request that names a store but may leave it out: resolves it with {@link #resolveStoreId}
     * (sent id, else the caller's single permitted store, else a 400) and then authorizes it with {@link #requireStoreAccess}.
     * Controllers and services use this instead of repeating the rule.
     */
    @Transactional(readOnly = true)
    public Store requireStoreAccessOrDefault(Long requestedStoreId) {
        return requireStoreAccess(resolveStoreId(requestedStoreId));
    }

    /** What a read-only, report-style endpoint may show: every store, or exactly these stores (possibly none). */
    public record ReadScope(boolean allStores, Set<Long> storeIds) {}

    /**
     * True when the caller may see every store at once: the OWNER role, or a caller whose permitted stores include every store
     * that exists (the {@code stores} table has no "active" flag, so every row counts). Roles other than OWNER grant nothing.
     */
    @Transactional(readOnly = true)
    public boolean hasAllStoresAccess() {
        if (RoleUtil.hasRole("OWNER")) {
            return true;
        }
        Set<Long> permitted = permittedStoreIds();
        if (permitted.isEmpty()) {
            return false;
        }
        return permitted.containsAll(storeRepository.findAll().stream().map(Store::getId).toList());
    }

    /**
     * The scope of a READ that has an optional store filter (reports). Never returns more than the caller may see:
     * <ul>
     *   <li>a store id that is sent: allowed for a caller with {@link #hasAllStoresAccess() all-stores access} (it must exist, else
     *       400 "Store not found") or for a permitted store ({@link #requireStoreAccess}); anything else is 403;</li>
     *   <li>no store id: every store for an all-stores caller, otherwise exactly the caller's permitted stores (an empty set when they
     *       have none - the result is then empty, not "everything").</li>
     * </ul>
     */
    @Transactional(readOnly = true)
    public ReadScope resolveReadScope(Long requestedStoreId) {
        boolean all = hasAllStoresAccess();
        if (requestedStoreId != null) {
            if (all) {
                storeRepository.findById(requestedStoreId).orElseThrow(() -> new ApiException("Store not found"));
            } else {
                requireStoreAccess(requestedStoreId);
            }
            return new ReadScope(false, Set.of(requestedStoreId));
        }
        return all ? new ReadScope(true, Set.of()) : new ReadScope(false, permittedStoreIds());
    }

    /**
     * Every store this caller may use right now - the set {@link #requireStoreAccess} would accept - for scoping list
     * results: a bound device gets exactly its active register's store, anyone else gets their ACTIVE memberships. It
     * is empty (never "everything") when the caller has no trusted store, so an empty set means an empty list.
     */
    @Transactional(readOnly = true)
    public Set<Long> permittedStoreIds() {
        if (ShiftResolver.boundRegisterId() != null) {
            Long trusted = trustedStoreId();
            return trusted == null ? Set.of() : Set.of(trusted);
        }
        User user = currentActiveUser();
        return user == null ? Set.of() : new HashSet<>(userStoreRepository.findActiveStoreIdsByUserId(user.getId()));
    }

    /** The store of the calling device's register, or null when the caller has no trusted store context. */
    @Transactional(readOnly = true)
    public Long trustedStoreId() {
        Long registerId = ShiftResolver.boundRegisterId();
        if (registerId == null) {
            return null;
        }
        Register register = registerRepository.findById(registerId).orElse(null);
        if (register == null || !register.isActive() || register.getStore() == null) {
            return null;
        }
        return register.getStore().getId();
    }

    /**
     * The calling user as resolved from the verified authentication context (never from the request), or null when
     * there is none, the user no longer exists, or the user is deactivated.
     */
    @Transactional(readOnly = true)
    public User currentActiveUser() {
        String username = SecurityUtil.currentUsername();
        if (username == null || username.isBlank()) {
            return null;
        }
        return userRepository.findByEmail(username).filter(User::isActive).orElse(null);
    }

    private boolean hasActiveMembership(Long storeId) {
        User user = currentActiveUser();
        return user != null && userStoreRepository.existsByUserIdAndStoreIdAndActiveTrue(user.getId(), storeId);
    }
}
