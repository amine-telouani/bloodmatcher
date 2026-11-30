package com.bloodmatcher.bloodmatcher.service;

import com.bloodmatcher.bloodmatcher.dto.UpdateDonorRequest;
import com.bloodmatcher.bloodmatcher.entity.Donor;
import com.bloodmatcher.bloodmatcher.entity.DonorResponse;
import com.bloodmatcher.bloodmatcher.enums.RequestStatus;
import com.bloodmatcher.bloodmatcher.enums.ResponseStatus;
import com.bloodmatcher.bloodmatcher.repository.DonorRepository;
import com.bloodmatcher.bloodmatcher.repository.DonorResponseRepository;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.test.util.ReflectionTestUtils;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verifyNoInteractions;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DonorServiceTest {

    @Mock
    private DonorRepository donorRepository;

    @Mock
    private DonorResponseRepository donorResponseRepository;

    @InjectMocks
    private DonorService donorService;

    @Test
    void updatesDonorLocationAvailabilityAndPhone() {
        Donor donor = new Donor();
        when(donorRepository.findByUserEmail("donor@test.com"))
                .thenReturn(Optional.of(donor));

        UpdateDonorRequest request = new UpdateDonorRequest();
        request.setLatitude(33.5731);
        request.setLongitude(-7.5898);
        request.setAvailable(false);
        request.setPhone("0612345678");

        Donor updated = donorService.updateDonor("donor@test.com", request);

        assertEquals(33.5731, updated.getLatitude());
        assertEquals(-7.5898, updated.getLongitude());
        assertEquals(false, updated.isAvailable());
        assertEquals("0612345678", updated.getPhone());
    }

    @Test
    void missingDonorThrowsEntityNotFound() {
        when(donorRepository.findByUserEmail("missing@test.com"))
                .thenReturn(Optional.empty());

        assertThrows(EntityNotFoundException.class,
                () -> donorService.getDonorForUser("missing@test.com"));
    }

    @Test
    void getProfileReturnsKnownDonor() {
        Donor donor = new Donor();
        donor.setFullName("Known Donor");
        when(donorRepository.findByUserEmail("donor@test.com"))
                .thenReturn(Optional.of(donor));

        Donor profile = donorService.getProfile("donor@test.com");

        assertEquals("Known Donor", profile.getFullName());
        verify(donorRepository).findByUserEmail("donor@test.com");
    }

    @Test
    void getProfileThrowsForUnknownDonor() {
        when(donorRepository.findByUserEmail("unknown@test.com"))
                .thenReturn(Optional.empty());

        EntityNotFoundException exception = assertThrows(EntityNotFoundException.class,
                () -> donorService.getProfile("unknown@test.com"));

        assertEquals("Donor not found", exception.getMessage());
    }

    @Test
    void getsOnlyNotifiedAlertsForDonor() {
        Donor donor = new Donor();
        DonorResponse response = new DonorResponse();
        when(donorRepository.findByUserEmail("donor@test.com"))
                .thenReturn(Optional.of(donor));
        when(donorResponseRepository.findByDonorUserEmailAndStatusAndRequestStatusAndRequestDeadlineAfter(
                eq("donor@test.com"), eq(ResponseStatus.NOTIFIED), eq(RequestStatus.OPEN), any(LocalDateTime.class)))
                .thenReturn(List.of(response));

        List<DonorResponse> alerts = donorService.getNotifiedAlerts("donor@test.com");

        assertEquals(List.of(response), alerts);
        verify(donorRepository).findByUserEmail("donor@test.com");
        verify(donorResponseRepository).findByDonorUserEmailAndStatusAndRequestStatusAndRequestDeadlineAfter(
                eq("donor@test.com"), eq(ResponseStatus.NOTIFIED), eq(RequestStatus.OPEN), any(LocalDateTime.class));
    }
    @Test
    void hidesOldAlertsDuringDonationCooldown() {
        ReflectionTestUtils.setField(donorService, "cooldownDays", 90);
        Donor donor = new Donor();
        donor.setLastDonationDate(LocalDate.now());
        when(donorRepository.findByUserEmail("donor@test.com")).thenReturn(Optional.of(donor));

        assertEquals(List.of(), donorService.getNotifiedAlerts("donor@test.com"));
        verifyNoInteractions(donorResponseRepository);
    }
}
