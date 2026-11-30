package com.bloodmatcher.bloodmatcher.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Per-IP fixed-window rate limiter to mitigate credential brute-forcing,
 * registration spam, and application-layer request floods.
 */
public class AuthRateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_NANOS = TimeUnit.MINUTES.toNanos(1);
    private static final int MAX_TRACKED_KEYS = 10_000;

    private final boolean enabled;
    private final int authRequestsPerMinute;
    private final int apiRequestsPerMinute;
    private final Map<String, WindowCounter> counters = new HashMap<>();
    private long lastCleanupNanos = System.nanoTime();

    public AuthRateLimitFilter(boolean enabled, int authRequestsPerMinute, int apiRequestsPerMinute) {
        this.enabled = enabled;
        this.authRequestsPerMinute = authRequestsPerMinute;
        this.apiRequestsPerMinute = apiRequestsPerMinute;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        if (!enabled || !path.startsWith("/api/")) {
            filterChain.doFilter(request, response);
            return;
        }

        boolean isAuthPath = path.equals("/api/auth") || path.startsWith("/api/auth/");
        int limit = isAuthPath ? authRequestsPerMinute : apiRequestsPerMinute;
        if (limit <= 0) {
            filterChain.doFilter(request, response);
            return;
        }

        String clientIp = request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
        String bucketKey = (isAuthPath ? "auth:" : "api:") + clientIp;
        if (!allowRequest(bucketKey, limit)) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader("Retry-After", "60");
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write("{\"error\":\"Too many requests. Please try again later.\"}");
            return;
        }

        filterChain.doFilter(request, response);
    }

    private synchronized boolean allowRequest(String key, int limit) {
        long now = System.nanoTime();
        if (now - lastCleanupNanos >= WINDOW_NANOS) {
            counters.values().removeIf(counter -> now - counter.windowStartNanos >= WINDOW_NANOS);
            lastCleanupNanos = now;
        }

        WindowCounter counter = counters.get(key);
        if (counter == null && counters.size() >= MAX_TRACKED_KEYS) {
            return false;
        }
        if (counter == null || now - counter.windowStartNanos >= WINDOW_NANOS) {
            counter = new WindowCounter(now);
            counters.put(key, counter);
        }
        if (counter.count >= limit) {
            return false;
        }
        counter.count++;
        return true;
    }

    private static final class WindowCounter {
        final long windowStartNanos;
        int count;

        WindowCounter(long windowStartNanos) {
            this.windowStartNanos = windowStartNanos;
        }
    }
}
