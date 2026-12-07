package com.kaknnea.pos.controller;

import com.kaknnea.pos.security.AuthorityService;
import com.kaknnea.pos.security.RateLimitFilter;
import com.kaknnea.pos.service.FeatureModuleService;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Vendor-only platform cache flush ({@code POST /api/platform/cache/clear}).
 * Strictly restricted to {@code ROLE_SUPER_ADMIN}.
 */
@RestController
@RequestMapping("/api/platform/cache")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class PlatformCacheController {

    private final AuthorityService authorityService;
    private final FeatureModuleService featureModuleService;
    @Autowired(required = false)
    private CacheManager cacheManager;
    @Autowired(required = false)
    private RateLimitFilter rateLimitFilter;

    public PlatformCacheController(AuthorityService authorityService, FeatureModuleService featureModuleService) {
        this.authorityService = authorityService;
        this.featureModuleService = featureModuleService;
    }

    @PostMapping("/clear")
    public Map<String, Object> clearAll() {
        List<String> cleared = new ArrayList<>();
        if (cacheManager != null) {
            for (String name : cacheManager.getCacheNames()) {
                Cache cache = cacheManager.getCache(name);
                if (cache != null) {
                    cache.clear();
                    cleared.add(name);
                }
            }
        }
        authorityService.invalidateAll();
        featureModuleService.invalidateCache();
        cleared.add("authorities");
        cleared.add("featureModules");
        if (rateLimitFilter != null) {
            rateLimitFilter.clearBuckets();
            cleared.add("rateLimitBuckets");
        }
        return Map.of("cleared", cleared);
    }
}
