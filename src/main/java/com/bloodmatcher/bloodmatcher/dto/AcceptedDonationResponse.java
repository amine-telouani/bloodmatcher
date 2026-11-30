package com.bloodmatcher.bloodmatcher.dto;

import com.bloodmatcher.bloodmatcher.enums.BloodType;

public record AcceptedDonationResponse(Long id, Long requestId, String donorName, BloodType bloodType) {
}
