package com.bloodmatcher.bloodmatcher.service;

import com.bloodmatcher.bloodmatcher.entity.BloodRequest;
import com.bloodmatcher.bloodmatcher.entity.Donor;
import com.bloodmatcher.bloodmatcher.entity.DonorResponse;
import com.bloodmatcher.bloodmatcher.entity.Hospital;
import com.bloodmatcher.bloodmatcher.entity.User;
import com.bloodmatcher.bloodmatcher.enums.RequestStatus;
import com.bloodmatcher.bloodmatcher.enums.ResponseStatus;
import com.bloodmatcher.bloodmatcher.repository.BloodRequestRepository;
import com.bloodmatcher.bloodmatcher.repository.DonorRepository;
import com.bloodmatcher.bloodmatcher.repository.DonorResponseRepository;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ResponseServiceTest {

    @Mock
    private DonorResponseRepository donorResponseRepository;

    @Mock private BloodRequestRepository bloodRequestRepository;
    @Mock private DonorRepository donorRepository;

    @InjectMocks
    private ResponseService responseService;

    @BeforeEach
    void configureCooldown() {
        ReflectionTestUtils.setField(responseService, "cooldownDays", 90);
    }

    @Test
    void acceptUnknownResponseThrowsNotFound() {
        when(donorResponseRepository.findRequestIdByResponseId(99L)).thenReturn(Optional.empty());

        assertThrows(EntityNotFoundException.class,
                () -> responseService.accept(99L, "donor@test.com"));
    }

    @Test
    void acceptWrongDonorThrowsAccessDenied() {
        DonorResponse response = response("donor@test.com");
        response.getDonor().getUser().setEmail("other@test.com");
        stubResponse(response);
        stubDonor(response);

        assertThrows(AccessDeniedException.class,
                () -> responseService.accept(1L, "donor@test.com"));
    }

    @Test
    void acceptAnsweredResponseThrowsConflict() {
        DonorResponse response = response("donor@test.com");
        response.setStatus(ResponseStatus.ACCEPTED);
        stubResponse(response);
        stubDonor(response);

        assertThrows(IllegalStateException.class,
                () -> responseService.accept(1L, "donor@test.com"));
    }

    @Test
    void acceptSetsStatusAndRespondedAt() {
        DonorResponse response = response("donor@test.com");
        stubResponse(response);
        stubDonor(response);

        DonorResponse updated = responseService.accept(1L, "donor@test.com");

        assertEquals(ResponseStatus.ACCEPTED, updated.getStatus());
        assertEquals(java.time.LocalDateTime.now().toLocalDate(),
                updated.getRespondedAt().toLocalDate());
    }

    @Test
    void declineSetsStatusAndRespondedAt() {
        DonorResponse response = response("donor@test.com");
        stubResponse(response);

        DonorResponse updated = responseService.decline(1L, "donor@test.com");

        assertEquals(ResponseStatus.DECLINED, updated.getStatus());
        assertEquals(java.time.LocalDateTime.now().toLocalDate(),
                updated.getRespondedAt().toLocalDate());
    }

    @Test
    void declineWrongStatusThrowsConflict() {
        DonorResponse response = response("donor@test.com");
        response.setStatus(ResponseStatus.DECLINED);
        stubResponse(response);

        assertThrows(IllegalStateException.class,
                () -> responseService.decline(1L, "donor@test.com"));
    }

    @Test
    void donatedWrongHospitalThrowsAccessDenied() {
        DonorResponse response = response("donor@test.com");
        response.setStatus(ResponseStatus.ACCEPTED);
        response.getRequest().getHospital().getUser().setEmail("other-hospital@test.com");
        stubResponse(response);

        assertThrows(AccessDeniedException.class,
                () -> responseService.donated(1L, "hospital@test.com"));
    }

    @Test
    void donatedSetsLastDonationDateToToday() {
        DonorResponse response = response("donor@test.com");
        response.setStatus(ResponseStatus.ACCEPTED);
        response.getRequest().getHospital().getUser().setEmail("hospital@test.com");
        stubResponse(response);
        stubDonor(response);

        DonorResponse updated = responseService.donated(1L, "hospital@test.com");

        assertEquals(ResponseStatus.DONATED, updated.getStatus());
        assertEquals(LocalDate.now(), updated.getDonor().getLastDonationDate());
        assertEquals(RequestStatus.OPEN, updated.getRequest().getStatus());
    }

    @Test
    void acceptsOnDay90ButNotDay89() {
        DonorResponse response = response("donor@test.com");
        stubResponse(response);
        stubDonor(response);
        response.getDonor().setLastDonationDate(LocalDate.now().minusDays(89));
        assertThrows(IllegalStateException.class, () -> responseService.accept(1L, "donor@test.com"));
        assertEquals(ResponseStatus.NOTIFIED, response.getStatus());
        response.getDonor().setLastDonationDate(LocalDate.now().minusDays(90));
        assertEquals(ResponseStatus.ACCEPTED, responseService.accept(1L, "donor@test.com").getStatus());
    }

    @Test
    void cannotConfirmAnotherAcceptedResponseDuringCooldown() {
        DonorResponse response = response("donor@test.com");
        response.setStatus(ResponseStatus.ACCEPTED);
        response.getDonor().setLastDonationDate(LocalDate.now());
        stubResponse(response);
        stubDonor(response);
        assertThrows(IllegalStateException.class, () -> responseService.donated(1L, "hospital@test.com"));
        assertEquals(ResponseStatus.ACCEPTED, response.getStatus());
    }

    @Test
    void lastConfirmedUnitFulfillsRequest() {
        DonorResponse response = response("donor@test.com");
        response.setStatus(ResponseStatus.ACCEPTED);
        stubResponse(response);
        stubDonor(response);
        when(donorResponseRepository.countByRequestIdAndStatusIn(10L, List.of(ResponseStatus.DONATED)))
                .thenReturn(1L);
        responseService.donated(1L, "hospital@test.com");
        assertEquals(RequestStatus.FULFILLED, response.getRequest().getStatus());
    }

    private void stubResponse(DonorResponse response) {
        when(donorResponseRepository.findRequestIdByResponseId(1L)).thenReturn(Optional.of(10L));
        when(bloodRequestRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(response.getRequest()));
        when(donorResponseRepository.findById(1L)).thenReturn(Optional.of(response));
    }

    private void stubDonor(DonorResponse response) {
        when(donorRepository.findByIdForUpdate(20L)).thenReturn(Optional.of(response.getDonor()));
    }

    private DonorResponse response(String donorEmail) {
        User donorUser = new User();
        donorUser.setEmail(donorEmail);

        Donor donor = new Donor();
        donor.setId(20L);
        donor.setUser(donorUser);

        User hospitalUser = new User();
        hospitalUser.setEmail("hospital@test.com");

        Hospital hospital = new Hospital();
        hospital.setUser(hospitalUser);

        BloodRequest request = new BloodRequest();
        request.setId(10L);
        request.setUnitsNeeded(2);
        request.setDeadline(LocalDateTime.now().plusHours(1));
        request.setHospital(hospital);

        DonorResponse response = new DonorResponse();
        response.setId(1L);
        response.setRequest(request);
        response.setDonor(donor);
        response.setStatus(ResponseStatus.NOTIFIED);
        return response;
    }
}
