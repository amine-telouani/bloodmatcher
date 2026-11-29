package com.bloodmatcher.bloodmatcher.event;

import com.bloodmatcher.bloodmatcher.notification.NotificationSender;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
@Slf4j
@RequiredArgsConstructor
public class NotificationListener {

    private final NotificationSender sender;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onDonorsMatched(DonorsMatchedEvent event) {
        for (Long donorId : event.getDonorIds()) {
            try {
                sender.send(event.getRequestId(), donorId);
            } catch (RuntimeException e) {
                log.error("Blood request {}: could not notify donor {}", event.getRequestId(), donorId, e);
            }
        }
    }
}
