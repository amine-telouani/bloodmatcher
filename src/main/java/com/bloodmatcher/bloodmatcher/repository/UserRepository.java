package com.bloodmatcher.bloodmatcher.repository;

import com.bloodmatcher.bloodmatcher.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);

    boolean existsByEmailIgnoreCase(String email);

    List<User> findTop2ByEmailIgnoreCase(String email);

    default Optional<User> findForAuthentication(String email) {
        String trimmedEmail = email == null ? "" : email.trim();
        return findByEmail(trimmedEmail).or(() -> {
            // Existing accounts may differ only by casing. Require their exact address in that case.
            List<User> matches = findTop2ByEmailIgnoreCase(trimmedEmail);
            return matches.size() == 1 ? Optional.of(matches.getFirst()) : Optional.empty();
        });
    }
}
