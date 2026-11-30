package com.bloodmatcher.bloodmatcher.security;

import com.bloodmatcher.bloodmatcher.config.SecurityConfig;
import com.bloodmatcher.bloodmatcher.controller.AdminController;
import com.bloodmatcher.bloodmatcher.controller.AuthController;
import com.bloodmatcher.bloodmatcher.controller.DonorController;
import com.bloodmatcher.bloodmatcher.controller.RequestController;
import com.bloodmatcher.bloodmatcher.controller.ResponseController;
import com.bloodmatcher.bloodmatcher.dto.AuthResponse;
import com.bloodmatcher.bloodmatcher.service.AdminService;
import com.bloodmatcher.bloodmatcher.service.AuthService;
import com.bloodmatcher.bloodmatcher.service.DonorService;
import com.bloodmatcher.bloodmatcher.service.RequestService;
import com.bloodmatcher.bloodmatcher.service.ResponseService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({
        AuthController.class,
        DonorController.class,
        RequestController.class,
        ResponseController.class,
        AdminController.class
})
@Import(SecurityConfig.class)
@TestPropertySource(properties = {"app.rate-limit.enabled=false"})
class SecurityHardeningTest {

    @Autowired private MockMvc mockMvc;

    @MockitoBean private AuthService authService;
    @MockitoBean private DonorService donorService;
    @MockitoBean private RequestService requestService;
    @MockitoBean private ResponseService responseService;
    @MockitoBean private AdminService adminService;

    @Test
    void allProtectedEndpointsRequireAuthenticationWithoutBasicPopupHeader() throws Exception {
        mockMvc.perform(get("/api/donors/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().doesNotExist("WWW-Authenticate"));
        mockMvc.perform(put("/api/donors/me").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/donors/me/alerts")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/requests")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/requests").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/requests/1")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/requests/1/cancel")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/responses/accepted")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/responses/1/accept")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/responses/1/decline")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/responses/1/donated")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/hospitals/pending")).andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/admin/hospitals/1/verify")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/stats")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/nonexistent-endpoint")).andExpect(status().isUnauthorized());

        verifyNoInteractions(donorService, requestService, responseService, adminService);
    }

    @Test
    void roleSeparationBlocksCrossRoleAccess() throws Exception {
        // DONOR cannot touch hospital or admin routes
        mockMvc.perform(get("/api/requests").with(user("d@test.com").roles("DONOR")))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/responses/1/donated").with(user("d@test.com").roles("DONOR")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/responses/accepted").with(user("d@test.com").roles("DONOR")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/stats").with(user("d@test.com").roles("DONOR")))
                .andExpect(status().isForbidden());

        // HOSPITAL cannot touch donor or admin routes
        mockMvc.perform(get("/api/donors/me").with(user("h@test.com").roles("HOSPITAL")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/donors/me/alerts").with(user("h@test.com").roles("HOSPITAL")))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/responses/1/accept").with(user("h@test.com").roles("HOSPITAL")))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/responses/1/decline").with(user("h@test.com").roles("HOSPITAL")))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/admin/hospitals/1/verify").with(user("h@test.com").roles("HOSPITAL")))
                .andExpect(status().isForbidden());

        // ADMIN cannot touch donor or hospital operational routes
        mockMvc.perform(get("/api/donors/me").with(user("a@test.com").roles("ADMIN")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/requests").with(user("a@test.com").roles("ADMIN")))
                .andExpect(status().isForbidden());

        verifyNoInteractions(donorService, requestService, responseService, adminService);
    }

    @Test
    void registrationIgnoresPrivilegeEscalationFields() throws Exception {
        when(authService.registerDonor(any()))
                .thenReturn(new AuthResponse("d@test.com", "DONOR", "Registration successful"));
        when(authService.registerHospital(any()))
                .thenReturn(new AuthResponse("h@test.com", "HOSPITAL", "Registration successful"));

        mockMvc.perform(post("/api/auth/register/donor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "d@test.com",
                                  "password": "Password123",
                                  "fullName": "Donor User",
                                  "phone": "+212600000000",
                                  "bloodType": "O_NEG",
                                  "latitude": 33.57,
                                  "longitude": -7.59,
                                  "role": "ADMIN",
                                  "enabled": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("DONOR"));

        mockMvc.perform(post("/api/auth/register/hospital")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "h@test.com",
                                  "password": "Password123",
                                  "name": "City Hospital",
                                  "city": "Casablanca",
                                  "latitude": 33.57,
                                  "longitude": -7.59,
                                  "role": "ADMIN",
                                  "verified": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("HOSPITAL"));
    }

    @ParameterizedTest
    @ValueSource(ints = {0, -1, 21, Integer.MAX_VALUE})
    void createRequestRejectsOutOfBoundsUnitsNeeded(int units) throws Exception {
        mockMvc.perform(post("/api/requests")
                        .with(user("h@test.com").roles("HOSPITAL"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "bloodType": "A_POS",
                                  "unitsNeeded": %d,
                                  "urgency": "CRITICAL"
                                }
                                """.formatted(units)))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(requestService);
    }

    @Test
    void registerDonorRejectsOversizedAndMalformedPayloads() throws Exception {
        String tooLongPassword = "A".repeat(73);
        String tooLongName = "N".repeat(121);

        // Password > 72 bytes (BCrypt limit / DoS)
        mockMvc.perform(post("/api/auth/register/donor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "d@test.com",
                                  "password": "%s",
                                  "fullName": "Donor",
                                  "phone": "+212600000000",
                                  "bloodType": "A_POS",
                                  "latitude": 33.5,
                                  "longitude": -7.5
                                }
                                """.formatted(tooLongPassword)))
                .andExpect(status().isBadRequest());

        // Injection / XSS characters in phone
        mockMvc.perform(post("/api/auth/register/donor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "d@test.com",
                                  "password": "Password123",
                                  "fullName": "Donor",
                                  "phone": "<script>alert(1)</script>",
                                  "bloodType": "A_POS",
                                  "latitude": 33.5,
                                  "longitude": -7.5
                                }
                                """))
                .andExpect(status().isBadRequest());

        // Oversized name & out-of-range coordinates
        mockMvc.perform(post("/api/auth/register/donor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "d@test.com",
                                  "password": "Password123",
                                  "fullName": "%s",
                                  "phone": "+212600000000",
                                  "bloodType": "A_POS",
                                  "latitude": 91.0,
                                  "longitude": -181.0
                                }
                                """.formatted(tooLongName)))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(authService);
    }

    @Test
    void updateDonorRejectsInvalidPhoneAndCoordinates() throws Exception {
        mockMvc.perform(put("/api/donors/me")
                        .with(user("d@test.com").roles("DONOR"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "latitude": 33.5,
                                  "longitude": -7.5,
                                  "available": true,
                                  "phone": "'; DROP TABLE donors;--"
                                }
                                """))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(donorService);
    }

    @Test
    void malformedJsonInvalidEnumsAndBadPathParamsReturnClean400WithoutLeaks() throws Exception {
        mockMvc.perform(post("/api/requests")
                        .with(user("h@test.com").roles("HOSPITAL"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{not valid json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Invalid request"))
                .andExpect(content().string(not(containsString("Jackson"))));

        mockMvc.perform(post("/api/requests")
                        .with(user("h@test.com").roles("HOSPITAL"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "bloodType": "'; DROP TABLE blood_requests;--",
                                  "unitsNeeded": 2,
                                  "urgency": "CRITICAL"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Invalid request"))
                .andExpect(content().string(not(containsString("BloodType"))));

        mockMvc.perform(get("/api/requests/not-a-number")
                        .with(user("h@test.com").roles("HOSPITAL")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Invalid request"));

        verifyNoInteractions(requestService);
    }

    @Test
    void internalExceptionsAndDatabaseConstraintErrorsDoNotLeakDetails() throws Exception {
        when(adminService.getStats())
                .thenThrow(new DataIntegrityViolationException("ERROR: duplicate key value violates unique constraint \"uk_internal\""));

        mockMvc.perform(get("/api/admin/stats").with(user("a@test.com").roles("ADMIN")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("Request conflicts with existing data"))
                .andExpect(content().string(not(containsString("uk_internal"))));

        when(adminService.getPendingHospitals())
                .thenThrow(new RuntimeException("jdbc:postgresql://internal-secret/db connection refused"));

        mockMvc.perform(get("/api/admin/hospitals/pending").with(user("a@test.com").roles("ADMIN")))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.error").value("An unexpected error occurred"))
                .andExpect(content().string(not(containsString("postgresql"))));
    }

    @Test
    void securityHeadersArePresentOnApiResponses() throws Exception {
        mockMvc.perform(get("/api/admin/stats").with(user("a@test.com").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(header().string("Referrer-Policy", "strict-origin-when-cross-origin"))
                .andExpect(header().string("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"))
                .andExpect(header().string("Permissions-Policy", "geolocation=(), microphone=(), camera=()"));
    }
}
