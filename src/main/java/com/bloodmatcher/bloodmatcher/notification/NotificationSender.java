package com.bloodmatcher.bloodmatcher.notification;

/** Delivers one "you may be able to help" alert to one donor. */
public interface NotificationSender {

    void send(Long requestId, Long donorId);
}
