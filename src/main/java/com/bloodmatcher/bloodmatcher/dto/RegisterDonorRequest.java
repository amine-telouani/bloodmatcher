package com.bloodmatcher.bloodmatcher.dto;

import com.bloodmatcher.bloodmatcher.enums.BloodType;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class RegisterDonorRequest {

    @Email @NotBlank @Size(max = 254)
    private String email;

    @NotBlank @Size(min = 8, max = 72)
    private String password;

    @NotBlank @Size(max = 120)
    private String fullName;

    @NotBlank @Size(min = 7, max = 20)
    @Pattern(regexp = "^\\+?[\\d\\s()-]{7,20}$", message = "Invalid phone number")
    private String phone;

    @NotNull
    private BloodType bloodType;

    @NotNull @DecimalMin("-90") @DecimalMax("90")
    private Double latitude;

    @NotNull @DecimalMin("-180") @DecimalMax("180")
    private Double longitude;

}
