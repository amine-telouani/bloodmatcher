package com.bloodmatcher.bloodmatcher.service;

import com.bloodmatcher.bloodmatcher.entity.Donor;
import com.bloodmatcher.bloodmatcher.entity.DonorResponse;
import com.bloodmatcher.bloodmatcher.enums.RequestStatus;
import com.bloodmatcher.bloodmatcher.enums.ResponseStatus;
import com.bloodmatcher.bloodmatcher.repository.DonorRepository;
import com.bloodmatcher.bloodmatcher.repository.DonorResponseRepository;
import com.bloodmatcher.bloodmatcher.dto.UpdateDonorRequest;
import com.bloodmatcher.bloodmatcher.util.EligibilityUtils;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DonorService {

    private final DonorRepository donorRepository;
    private final DonorResponseRepository donorResponseRepository;

    @Value("${app.donation.cooldown-days}")
    private int cooldownDays;

    @Transactional(readOnly = true)
    public Donor getDonorForUser(String email) {
        return donorRepository.findByUserEmail(email)
                .orElseThrow(() -> new EntityNotFoundException("Donor not found"));
    }

    @Transactional(readOnly = true)
    public Donor getProfile(String email) {
        return getDonorForUser(email);
    }

    @Transactional
    public Donor updateDonor(String email, UpdateDonorRequest request) {
        Donor donor = getDonorForUser(email);
        donor.setLatitude(request.getLatitude());
        donor.setLongitude(request.getLongitude());
        donor.setAvailable(request.getAvailable());
        donor.setPhone(request.getPhone());
        return donor;
    }

    @Transactional(readOnly = true)
    public List<DonorResponse> getNotifiedAlerts(String email) {
        Donor donor = getDonorForUser(email);
        if (!EligibilityUtils.isPastCooldown(donor.getLastDonationDate(), cooldownDays, LocalDate.now())) {
            return List.of();
        }
        return donorResponseRepository.findByDonorUserEmailAndStatusAndRequestStatusAndRequestDeadlineAfter(
                email, ResponseStatus.NOTIFIED, RequestStatus.OPEN, LocalDateTime.now());
    }
}
