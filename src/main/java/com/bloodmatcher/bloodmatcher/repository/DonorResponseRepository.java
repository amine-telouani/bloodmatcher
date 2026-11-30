package com.bloodmatcher.bloodmatcher.repository;

import com.bloodmatcher.bloodmatcher.entity.DonorResponse;
import com.bloodmatcher.bloodmatcher.enums.RequestStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.bloodmatcher.bloodmatcher.enums.ResponseStatus;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Collection;
import java.util.Optional;

public interface DonorResponseRepository extends JpaRepository<DonorResponse, Long> {

    @Query("SELECT r.donor.id FROM DonorResponse r WHERE r.request.id = :requestId")
    List<Long> findDonorIdsByRequestId(@Param("requestId") Long requestId);

    @Query("SELECT r.request.id FROM DonorResponse r WHERE r.id = :id")
    Optional<Long> findRequestIdByResponseId(@Param("id") Long id);

    List<DonorResponse> findByDonorUserEmailAndStatusAndRequestStatusAndRequestDeadlineAfter(
            String email, ResponseStatus status, RequestStatus requestStatus, LocalDateTime now);

    List<DonorResponse> findByRequestIdAndStatus(Long requestId, ResponseStatus status);

    @EntityGraph(attributePaths = {"donor", "request"})
    List<DonorResponse> findByRequestHospitalUserEmailAndStatusAndRequestStatusAndRequestDeadlineAfterOrderByRespondedAtDesc(
            String hospitalEmail, ResponseStatus status, RequestStatus requestStatus, LocalDateTime now);

    long countByRequestIdAndStatusIn(Long requestId, Collection<ResponseStatus> statuses);

    long countByStatus(ResponseStatus status);

}
