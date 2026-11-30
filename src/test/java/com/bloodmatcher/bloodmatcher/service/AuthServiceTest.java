package com.bloodmatcher.bloodmatcher.service;

import com.bloodmatcher.bloodmatcher.dto.AuthResponse;
import com.bloodmatcher.bloodmatcher.dto.LoginRequest;
import com.bloodmatcher.bloodmatcher.dto.RegisterDonorRequest;
import com.bloodmatcher.bloodmatcher.entity.User;
import com.bloodmatcher.bloodmatcher.enums.BloodType;
import com.bloodmatcher.bloodmatcher.enums.Role;
import com.bloodmatcher.bloodmatcher.exception.EmailAlreadyUsedException;
import com.bloodmatcher.bloodmatcher.repository.DonorRepository;
import com.bloodmatcher.bloodmatcher.repository.HospitalRepository;
import com.bloodmatcher.bloodmatcher.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private DonorRepository donorRepository;
    @Mock private HospitalRepository hospitalRepository;
    @Mock private PasswordEncoder passwordEncoder;

    @InjectMocks private AuthService authService;

    @Test
    void registerDonorNormalizesEmailAndHashesPassword() {
        RegisterDonorRequest req = new RegisterDonorRequest();
        req.setEmail("  Donor@Test.COM ");
        req.setPassword("Password123");
        req.setFullName("  Jane Doe ");
        req.setPhone(" +212600000000 ");
        req.setBloodType(BloodType.O_NEG);
        req.setLatitude(33.57);
        req.setLongitude(-7.59);

        when(userRepository.existsByEmailIgnoreCase("donor@test.com")).thenReturn(false);
        when(passwordEncoder.encode("Password123")).thenReturn("$2a$10$hashed");

        AuthResponse res = authService.registerDonor(req);

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertEquals("donor@test.com", userCaptor.getValue().getEmail());
        assertEquals("$2a$10$hashed", userCaptor.getValue().getPasswordHash());
        assertEquals(Role.DONOR, userCaptor.getValue().getRole());
        assertEquals("donor@test.com", res.getEmail());
    }

    @Test
    void duplicateEmailDoesNotEchoUserInput() {
        RegisterDonorRequest req = new RegisterDonorRequest();
        req.setEmail("Taken@Test.com");
        req.setPassword("Password123");
        req.setFullName("Jane");
        req.setPhone("+212600000000");
        req.setBloodType(BloodType.A_POS);
        req.setLatitude(33.57);
        req.setLongitude(-7.59);

        when(userRepository.existsByEmailIgnoreCase("taken@test.com")).thenReturn(true);

        EmailAlreadyUsedException ex = assertThrows(
                EmailAlreadyUsedException.class, () -> authService.registerDonor(req));
        assertFalse(ex.getMessage().contains("taken@test.com"));
        assertFalse(ex.getMessage().contains("Taken@Test.com"));
    }

    @Test
    void disabledUserIsRejectedOnLoginWithGenericError() {
        User user = new User();
        user.setEmail("disabled@test.com");
        user.setPasswordHash("hashed");
        user.setRole(Role.DONOR);
        user.setEnabled(false);

        LoginRequest req = new LoginRequest();
        req.setEmail("DISABLED@test.com");
        req.setPassword("Password123");

        when(userRepository.findForAuthentication("DISABLED@test.com")).thenReturn(Optional.of(user));

        BadCredentialsException ex = assertThrows(
                BadCredentialsException.class, () -> authService.login(req));
        assertEquals("Invalid email or password", ex.getMessage());
    }

    @Test
    void customUserDetailsServicePreservesStoredEmailForOwnershipChecks() {
        User user = new User();
        user.setEmail("Donor@Test.com");
        user.setPasswordHash("hashed");
        user.setRole(Role.DONOR);

        when(userRepository.findForAuthentication("donor@test.com")).thenReturn(Optional.of(user));

        CustomUserDetailsService detailsService = new CustomUserDetailsService(userRepository);
        assertEquals("Donor@Test.com", detailsService.loadUserByUsername("donor@test.com").getUsername());
    }
}
