package com.kaknnea.pos.service;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.kaknnea.pos.domain.Device;
import com.kaknnea.pos.domain.DeviceEnrollmentCode;
import com.kaknnea.pos.domain.User;
import com.kaknnea.pos.repository.DeviceEnrollmentCodeRepository;
import com.kaknnea.pos.repository.DeviceRepository;
import com.kaknnea.pos.repository.UserRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class DeviceEnrollmentServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-25T01:00:00Z");
    private static final String CODE = "HEKXU7Q526";
    private static final Long ISSUER_ID = 42L;

    @Mock private DeviceEnrollmentCodeRepository codes;
    @Mock private DeviceRepository devices;
    @Mock private UserRepository users;
    @Mock private AuditService auditService;

    private DeviceEnrollmentService service;

    @BeforeEach
    void setUp() {
        service = new DeviceEnrollmentService(codes, devices, users, Clock.fixed(NOW, ZoneOffset.UTC));
        ReflectionTestUtils.setField(service, "auditService", auditService);
    }

    @Test
    void reloadsCodeIssuerAfterRedeemBeforeWritingAuditEntry() {
        User issuer = new User();
        issuer.setId(ISSUER_ID);
        DeviceEnrollmentCode row = new DeviceEnrollmentCode();
        row.setId(7L);
        row.setCodeHash(DeviceEnrollmentService.sha256Hex(CODE));
        row.setIssuedBy(issuer);
        row.setExpiresAt(NOW.plusSeconds(900));

        when(codes.findByCodeHash(DeviceEnrollmentService.sha256Hex(CODE))).thenReturn(Optional.of(row));
        when(codes.redeem(7L, "POS-new", NOW)).thenReturn(1);
        when(devices.findByTerminalId("POS-new")).thenReturn(Optional.empty());
        when(users.findById(ISSUER_ID)).thenReturn(Optional.of(issuer));
        when(devices.save(any(Device.class))).thenAnswer(invocation -> {
            Device saved = invocation.getArgument(0);
            saved.setId(99L);
            return saved;
        });

        String secret = service.enroll("POS-new", CODE, "127.0.0.1");

        ArgumentCaptor<Device> savedDevice = ArgumentCaptor.forClass(Device.class);
        verify(devices).save(savedDevice.capture());
        assertTrue(DeviceEnrollmentService.secretMatches(savedDevice.getValue().getSecretHash(), secret));
        InOrder order = inOrder(codes, users, auditService);
        order.verify(codes).redeem(7L, "POS-new", NOW);
        order.verify(users).findById(ISSUER_ID);
        order.verify(auditService).log(
                eq(issuer), eq("DEVICE_ENROLL"), eq("Device"), eq("99"), eq(null), any());
    }
}
