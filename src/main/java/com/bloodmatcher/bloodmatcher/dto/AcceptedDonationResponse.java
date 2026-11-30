package com.bloodmatcher.bloodmatcher.dto;

import com.bloodmatcher.bloodmatcher.enums.BloodType;

import java.time.LocalDateTime;

public record AcceptedDonationResponse(
        Long id, Long requestId, String donorName, BloodType bloodType, LocalDateTime requestCreatedAt) {
}
