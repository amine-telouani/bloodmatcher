package com.bloodmatcher.bloodmatcher.notification;

import com.bloodmatcher.bloodmatcher.entity.BloodRequest;
import com.bloodmatcher.bloodmatcher.entity.Donor;
import com.bloodmatcher.bloodmatcher.entity.Hospital;
import com.bloodmatcher.bloodmatcher.entity.User;
import com.bloodmatcher.bloodmatcher.enums.BloodType;
import com.bloodmatcher.bloodmatcher.enums.Urgency;
import com.bloodmatcher.bloodmatcher.repository.BloodRequestRepository;
import com.bloodmatcher.bloodmatcher.repository.DonorRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class EmailNotificationSenderTest {

    private final JavaMailSender mailSender = mock(JavaMailSender.class);
    private final DonorRepository donors = mock(DonorRepository.class);
    private final BloodRequestRepository requests = mock(BloodRequestRepository.class);
    private final EmailNotificationSender sender = new EmailNotificationSender(mailSender, donors, requests);

    @Test
    void sendsAnEmailToTheDonor() {
        ReflectionTestUtils.setField(sender, "from", "noreply@test");
        User user = new User();
        user.setEmail("donor@test.com");
        Donor donor = new Donor();
        donor.setUser(user);
        donor.setFullName("Sara");
        Hospital hospital = new Hospital();
        hospital.setName("City Hospital");
        hospital.setCity("Casablanca");
        BloodRequest request = new BloodRequest();
        request.setHospital(hospital);
        request.setBloodType(BloodType.A_POS);
        request.setUnitsNeeded(2);
        request.setUrgency(Urgency.CRITICAL);
        when(donors.findById(1L)).thenReturn(Optional.of(donor));
        when(requests.findById(100L)).thenReturn(Optional.of(request));

        sender.send(100L, 1L);

        ArgumentCaptor<SimpleMailMessage> sent = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender).send(sent.capture());
        assertEquals("donor@test.com", sent.getValue().getTo()[0]);
        assertTrue(sent.getValue().getText().contains("City Hospital"));
    }

    @Test
    void failsWhenTheDonorDoesNotExist() {
        when(donors.findById(1L)).thenReturn(Optional.empty());

        assertThrows(IllegalStateException.class, () -> sender.send(100L, 1L));
    }
}
