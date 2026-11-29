package com.bloodmatcher.bloodmatcher.notification;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@Slf4j
@ConditionalOnProperty(name = "app.notifications.channel", havingValue = "log", matchIfMissing = true)
public class LogNotificationSender implements NotificationSender {

    @Override
    public void send(Long requestId, Long donorId) {
        log.info("Blood request {}: donor {} notified", requestId, donorId);
    }
}
