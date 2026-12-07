package com.audit.platform.transaction.config;

import com.audit.platform.transaction.entity.Transaction;
import com.audit.platform.transaction.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Component
@Profile("!test")
@RequiredArgsConstructor
@Slf4j
public class TransactionDataSeeder implements CommandLineRunner {

    private final TransactionRepository transactionRepository;

    @Override
    public void run(String... args) {
        if (transactionRepository.count() > 0) {
            return;
        }

        List<Transaction> seeds = List.of(
                Transaction.builder()
                        .reference("FAC-2026-0891")
                        .supplierId(1L)
                        .amount(new BigDecimal("42500.00"))
                        .currency("EUR")
                        .type("INVOICE")
                        .transactionDate(LocalDateTime.of(2026, 11, 18, 10, 30))
                        .createdBy("k.benali")
                        .status("APPROVED")
                        .idempotencyKey("SEED-TX-1")
                        .build(),
                Transaction.builder()
                        .reference("FAC-2026-0892")
                        .supplierId(2L)
                        .amount(new BigDecimal("128000.00"))
                        .currency("EUR")
                        .type("INVOICE")
                        .transactionDate(LocalDateTime.of(2026, 11, 20, 15, 45))
                        .createdBy("s.alami")
                        .status("FLAGGED")
                        .idempotencyKey("SEED-TX-2")
                        .build(),
                Transaction.builder()
                        .reference("PAY-2026-0412")
                        .supplierId(3L)
                        .amount(new BigDecimal("64200.50"))
                        .currency("EUR")
                        .type("PAYMENT")
                        .transactionDate(LocalDateTime.of(2026, 11, 22, 9, 10))
                        .createdBy("k.benali")
                        .status("FLAGGED")
                        .idempotencyKey("SEED-TX-3")
                        .build(),
                Transaction.builder()
                        .reference("PAY-2026-0413")
                        .supplierId(3L)
                        .amount(new BigDecimal("64200.50"))
                        .currency("EUR")
                        .type("PAYMENT")
                        .transactionDate(LocalDateTime.of(2026, 11, 22, 9, 14))
                        .createdBy("k.benali")
                        .status("FLAGGED")
                        .idempotencyKey("SEED-TX-4")
                        .build(),
                Transaction.builder()
                        .reference("FAC-2026-0910")
                        .supplierId(4L)
                        .amount(new BigDecimal("19500.00"))
                        .currency("USD")
                        .type("INVOICE")
                        .transactionDate(LocalDateTime.of(2026, 11, 25, 17, 20))
                        .createdBy("m.tazi")
                        .status("FLAGGED")
                        .idempotencyKey("SEED-TX-5")
                        .build(),
                Transaction.builder()
                        .reference("FAC-2026-0915")
                        .supplierId(5L)
                        .amount(new BigDecimal("18400.00"))
                        .currency("MAD")
                        .type("INVOICE")
                        .transactionDate(LocalDateTime.of(2026, 11, 28, 11, 0))
                        .createdBy("s.alami")
                        .status("APPROVED")
                        .idempotencyKey("SEED-TX-6")
                        .build(),
                Transaction.builder()
                        .reference("TRF-2026-0199")
                        .supplierId(6L)
                        .amount(new BigDecimal("87900.00"))
                        .currency("EUR")
                        .type("TRANSFER")
                        .transactionDate(LocalDateTime.of(2026, 12, 1, 14, 5))
                        .createdBy("m.tazi")
                        .status("REJECTED")
                        .idempotencyKey("SEED-TX-7")
                        .build(),
                Transaction.builder()
                        .reference("AVO-2026-0044")
                        .supplierId(1L)
                        .amount(new BigDecimal("4200.00"))
                        .currency("EUR")
                        .type("CREDIT_NOTE")
                        .transactionDate(LocalDateTime.of(2026, 12, 3, 16, 15))
                        .createdBy("k.benali")
                        .status("PENDING")
                        .idempotencyKey("SEED-TX-8")
                        .build(),
                Transaction.builder()
                        .reference("FAC-2026-0932")
                        .supplierId(2L)
                        .amount(new BigDecimal("49800.00"))
                        .currency("EUR")
                        .type("INVOICE")
                        .transactionDate(LocalDateTime.of(2026, 12, 4, 9, 50))
                        .createdBy("s.alami")
                        .status("PENDING")
                        .idempotencyKey("SEED-TX-9")
                        .build(),
                Transaction.builder()
                        .reference("FAC-2026-0933")
                        .supplierId(2L)
                        .amount(new BigDecimal("49500.00"))
                        .currency("EUR")
                        .type("INVOICE")
                        .transactionDate(LocalDateTime.of(2026, 12, 4, 10, 2))
                        .createdBy("s.alami")
                        .status("FLAGGED")
                        .idempotencyKey("SEED-TX-10")
                        .build()
        );

        transactionRepository.saveAll(seeds);
        log.info("[Seed] {} transactions MVP initialisées dans transaction_db.", seeds.size());
    }
}
