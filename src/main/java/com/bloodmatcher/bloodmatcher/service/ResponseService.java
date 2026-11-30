package com.bloodmatcher.bloodmatcher.service;

import com.bloodmatcher.bloodmatcher.dto.AcceptedDonationResponse;
import com.bloodmatcher.bloodmatcher.entity.BloodRequest;
import com.bloodmatcher.bloodmatcher.entity.Donor;
import com.bloodmatcher.bloodmatcher.entity.DonorResponse;
import com.bloodmatcher.bloodmatcher.enums.RequestStatus;
import com.bloodmatcher.bloodmatcher.enums.ResponseStatus;
import com.bloodmatcher.bloodmatcher.repository.BloodRequestRepository;
import com.bloodmatcher.bloodmatcher.repository.DonorRepository;
import com.bloodmatcher.bloodmatcher.repository.DonorResponseRepository;
import com.bloodmatcher.bloodmatcher.util.EligibilityUtils;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ResponseService {

    private final DonorResponseRepository donorResponseRepository;
    private final BloodRequestRepository bloodRequestRepository;
    private final DonorRepository donorRepository;

    @Value("${app.donation.cooldown-days}")
    private int cooldownDays;

    @Transactional(readOnly = true)
    public List<AcceptedDonationResponse> getAcceptedDonations(String hospitalEmail) {
        LocalDate today = LocalDate.now();
        return donorResponseRepository.findByRequestHospitalUserEmailAndStatusAndRequestStatusAndRequestDeadlineAfterOrderByRespondedAtDesc(
                hospitalEmail, ResponseStatus.ACCEPTED, RequestStatus.OPEN, LocalDateTime.now()).stream()
                .filter(response -> EligibilityUtils.isPastCooldown(response.getDonor().getLastDonationDate(), cooldownDays, today))
                .map(response -> new AcceptedDonationResponse(response.getId(), response.getRequest().getId(),
                        response.getDonor().getFullName(), response.getRequest().getBloodType(),
                        response.getRequest().getCreatedAt()))
                .toList();
    }

    @Transactional
    public DonorResponse accept(Long id, String email) {
        DonorResponse response = getLockedResponse(id);
        Donor donor = lockDonor(response);
        ensureDonorOwnsResponse(donor, email);
        ensureNotAnswered(response);
        ensureOpen(response.getRequest());
        ensurePastCooldown(donor, LocalDate.now());
        response.setStatus(ResponseStatus.ACCEPTED);
        response.setRespondedAt(LocalDateTime.now());
        return response;
    }

    @Transactional
    public DonorResponse decline(Long id, String email) {
        DonorResponse response = getLockedResponse(id);
        ensureDonorOwnsResponse(response.getDonor(), email);
        ensureNotAnswered(response);
        response.setStatus(ResponseStatus.DECLINED);
        response.setRespondedAt(LocalDateTime.now());
        return response;
    }

    @Transactional
    public DonorResponse donated(Long id, String email) {
        DonorResponse response = getLockedResponse(id);
        BloodRequest request = response.getRequest();

        if (!request.getHospital().getUser().getEmail().equals(email)) {
            throw new AccessDeniedException("Not your request");
        }
        if (response.getStatus() != ResponseStatus.ACCEPTED) {
            throw new IllegalStateException("Donor has not accepted");
        }
        Donor donor = lockDonor(response);
        ensureOpen(request);
        LocalDate today = LocalDate.now();
        ensurePastCooldown(donor, today);

        long confirmed = donorResponseRepository.countByRequestIdAndStatusIn(request.getId(), List.of(ResponseStatus.DONATED));
        response.setStatus(ResponseStatus.DONATED);
        donor.setLastDonationDate(today);
        if (confirmed + 1 >= request.getUnitsNeeded()) {
            request.setStatus(RequestStatus.FULFILLED);
        }
        return response;
    }

    private void ensureDonorOwnsResponse(Donor donor, String email) {
        if (!donor.getUser().getEmail().equals(email)) {
            throw new AccessDeniedException("Not your response");
        }
    }

    private DonorResponse getLockedResponse(Long id) {
        Long requestId = donorResponseRepository.findRequestIdByResponseId(id)
                .orElseThrow(() -> new EntityNotFoundException("Response not found"));
        bloodRequestRepository.findByIdForUpdate(requestId)
                .orElseThrow(() -> new EntityNotFoundException("Request not found"));
        return donorResponseRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Response not found"));
    }

    private Donor lockDonor(DonorResponse response) {
        return donorRepository.findByIdForUpdate(response.getDonor().getId())
                .orElseThrow(() -> new EntityNotFoundException("Donor not found"));
    }

    private void ensureOpen(BloodRequest request) {
        if (request.getStatus() != RequestStatus.OPEN || !request.getDeadline().isAfter(LocalDateTime.now())) {
            throw new IllegalStateException("This request is no longer open");
        }
    }

    private void ensurePastCooldown(Donor donor, LocalDate today) {
        if (!EligibilityUtils.isPastCooldown(donor.getLastDonationDate(), cooldownDays, today)) {
            throw new IllegalStateException("Donor is eligible again on " + donor.getLastDonationDate().plusDays(cooldownDays));
        }
    }

    private void ensureNotAnswered(DonorResponse response) {
        if (response.getStatus() != ResponseStatus.NOTIFIED) {
            throw new IllegalStateException("Response already answered");
        }
    }
}
