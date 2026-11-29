package com.bloodmatcher.bloodmatcher.notification;

import com.bloodmatcher.bloodmatcher.entity.BloodRequest;
import com.bloodmatcher.bloodmatcher.entity.Donor;
import com.bloodmatcher.bloodmatcher.repository.BloodRequestRepository;
import com.bloodmatcher.bloodmatcher.repository.DonorRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Slf4j
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.notifications.channel", havingValue = "email")
public class EmailNotificationSender implements NotificationSender {

    private final JavaMailSender mailSender;
    private final DonorRepository donorRepository;
    private final BloodRequestRepository requestRepository;

    @Value("${app.notifications.from:no-reply@bloodmatcher.local}")
    private String from;

    @Override
    @Transactional(readOnly = true)
    public void send(Long requestId, Long donorId) {
        Donor donor = donorRepository.findById(donorId)
                .orElseThrow(() -> new IllegalStateException("Donor " + donorId + " not found"));
        BloodRequest request = requestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalStateException("Blood request " + requestId + " not found"));

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(donor.getUser().getEmail());
        message.setSubject("Blood Matcher: " + request.getBloodType() + " needed nearby");
        message.setText("Hello " + donor.getFullName() + ",\n\n"
                + request.getHospital().getName() + " (" + request.getHospital().getCity() + ") needs "
                + request.getUnitsNeeded() + " unit(s) of " + request.getBloodType()
                + ". Urgency: " + request.getUrgency() + ".\n\n"
                + "Open Blood Matcher to accept or decline. There is no penalty for declining.\n");
        mailSender.send(message);
        log.info("Blood request {}: donor {} notified by email", requestId, donorId);
    }
}
