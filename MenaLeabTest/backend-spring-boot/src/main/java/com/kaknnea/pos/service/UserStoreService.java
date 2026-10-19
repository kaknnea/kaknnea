package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.Store;
import com.kaknnea.pos.domain.User;
import com.kaknnea.pos.domain.UserStore;
import com.kaknnea.pos.dto.UserStoreDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.repository.StoreRepository;
import com.kaknnea.pos.repository.UserRepository;
import com.kaknnea.pos.repository.UserStoreRepository;
import com.kaknnea.pos.security.StoreAccessService;
import java.util.List;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * User-to-store membership: which stores a user may use from an unbound client (see {@link StoreAccessService}).
 * Nothing here grants anything implicitly - a membership exists only because an administrator granted it.
 */
@Service
public class UserStoreService {

    private final UserRepository userRepository;
    private final StoreRepository storeRepository;
    private final UserStoreRepository userStoreRepository;
    private final StoreAccessService storeAccess;

    public UserStoreService(UserRepository userRepository, StoreRepository storeRepository,
                            UserStoreRepository userStoreRepository, StoreAccessService storeAccess) {
        this.userRepository = userRepository;
        this.storeRepository = storeRepository;
        this.userStoreRepository = userStoreRepository;
        this.storeAccess = storeAccess;
    }

    /** The stores the CALLER (resolved from authentication, never from the request) may use. May be empty. */
    @Transactional(readOnly = true)
    public List<UserStoreDtos.PermittedStoreResponse> listMine() {
        User me = storeAccess.currentActiveUser();
        if (me == null) {
            throw new AccessDeniedException("Not authorized");
        }
        return userStoreRepository.findActiveByUserIdWithStore(me.getId()).stream().map(us -> {
            UserStoreDtos.PermittedStoreResponse r = new UserStoreDtos.PermittedStoreResponse();
            r.setId(us.getStore().getId());
            r.setName(us.getStore().getName());
            r.setAddress(us.getStore().getAddress());
            return r;
        }).toList();
    }

    /** Administrator view of a user's memberships, revoked ones included. */
    @Transactional(readOnly = true)
    public List<UserStoreDtos.MembershipResponse> listFor(Long userId) {
        requireUser(userId);
        return userStoreRepository.findAllByUserIdWithStore(userId).stream().map(this::toResponse).toList();
    }

    /** Grants, or reactivates, the membership. Repeating it changes nothing. */
    @Transactional
    public UserStoreDtos.MembershipResponse grant(Long userId, Long storeId) {
        User admin = storeAccess.currentActiveUser();
        if (admin == null) {
            throw new AccessDeniedException("Not authorized");
        }
        User target = requireUser(userId);
        Store store = storeRepository.findById(storeId).orElseThrow(() -> new ApiException("Store not found"));
        UserStore membership = userStoreRepository.findByUserIdAndStoreId(userId, storeId).orElse(null);
        if (membership == null) {
            membership = new UserStore();
            membership.setUser(target);
            membership.setStore(store);
            membership.setActive(true);
            membership.setGrantedBy(admin);
        } else if (!membership.isActive()) {
            membership.setActive(true);
            membership.setGrantedBy(admin);
        }
        return toResponse(userStoreRepository.saveAndFlush(membership));
    }

    /** Revokes the membership. Repeating it, or revoking one that never existed, is a no-op. */
    @Transactional
    public void revoke(Long userId, Long storeId) {
        requireUser(userId);
        storeRepository.findById(storeId).orElseThrow(() -> new ApiException("Store not found"));
        userStoreRepository.findByUserIdAndStoreId(userId, storeId).ifPresent(membership -> {
            if (membership.isActive()) {
                membership.setActive(false);
                userStoreRepository.saveAndFlush(membership);
            }
        });
    }

    private User requireUser(Long userId) {
        return userRepository.findById(userId).orElseThrow(() -> new ApiException("User not found"));
    }

    private UserStoreDtos.MembershipResponse toResponse(UserStore us) {
        UserStoreDtos.MembershipResponse r = new UserStoreDtos.MembershipResponse();
        r.setStoreId(us.getStore().getId());
        r.setStoreName(us.getStore().getName());
        r.setAddress(us.getStore().getAddress());
        r.setActive(us.isActive());
        r.setGrantedBy(us.getGrantedBy() == null ? null : us.getGrantedBy().getId());
        r.setUpdatedAt(us.getUpdatedAt());
        return r;
    }
}
