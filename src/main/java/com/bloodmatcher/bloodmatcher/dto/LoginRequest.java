package com.bloodmatcher.bloodmatcher.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter

public class LoginRequest {

    @Email @NotBlank @Size(max = 254)
    private String email;

    @NotBlank @Size(max = 72)
    private String password;

}
