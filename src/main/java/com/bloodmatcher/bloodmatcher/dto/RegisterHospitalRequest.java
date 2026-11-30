package com.bloodmatcher.bloodmatcher.dto;

import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter

public class RegisterHospitalRequest {

    @Email @NotBlank @Size(max = 254)
    private String email;

    @NotBlank @Size(min = 8, max = 72)
    private String password;

    @NotBlank @Size(max = 150)
    private String name;

    @NotBlank @Size(max = 100)
    private String city;

    @NotNull @DecimalMin("-90") @DecimalMax("90")
    private Double latitude;

    @NotNull @DecimalMin("-180") @DecimalMax("180")
    private Double longitude;

}
