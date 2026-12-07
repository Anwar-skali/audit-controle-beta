package com.audit.platform.supplier.config;

import com.audit.platform.supplier.entity.Supplier;
import com.audit.platform.supplier.repository.SupplierRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Component
@Profile("!test")
@RequiredArgsConstructor
@Slf4j
public class SupplierDataSeeder implements CommandLineRunner {

    private final SupplierRepository supplierRepository;

    @Override
    public void run(String... args) {
        if (supplierRepository.count() > 0) {
            return;
        }

        List<Supplier> seeds = List.of(
                Supplier.builder()
                        .name("Atlas Logistique SARL")
                        .taxId("MA-ICE-001849201")
                        .country("Maroc")
                        .bankAccount("MA64 011 780 00001234567890 12")
                        .status("ACTIVE")
                        .idempotencyKey("SEED-SUP-1")
                        .createdAt(LocalDateTime.of(2026, 9, 12, 9, 15))
                        .build(),
                Supplier.builder()
                        .name("Maghreb Tech Solutions SA")
                        .taxId("MA-ICE-002930114")
                        .country("Maroc")
                        .bankAccount("MA64 007 810 00009876543210 45")
                        .status("ACTIVE")
                        .idempotencyKey("SEED-SUP-2")
                        .createdAt(LocalDateTime.of(2026, 9, 18, 14, 20))
                        .build(),
                Supplier.builder()
                        .name("EuroMed Equipements SAS")
                        .taxId("FR-TVA-884201938")
                        .country("France")
                        .bankAccount("FR76 3000 6000 0112 3456 7890 189")
                        .status("ACTIVE")
                        .idempotencyKey("SEED-SUP-3")
                        .createdAt(LocalDateTime.of(2026, 10, 2, 11, 5))
                        .build(),
                Supplier.builder()
                        .name("Global Consulting Partners Ltd")
                        .taxId("UK-VAT-559102847")
                        .country("Royaume-Uni")
                        .bankAccount("GB29 NWBK 6016 1331 9268 19")
                        .status("INACTIVE")
                        .idempotencyKey("SEED-SUP-4")
                        .createdAt(LocalDateTime.of(2026, 10, 14, 16, 40))
                        .build(),
                Supplier.builder()
                        .name("Souss Energie & Maintenance")
                        .taxId("MA-ICE-004192837")
                        .country("Maroc")
                        .bankAccount("MA64 190 780 21211099887766 01")
                        .status("ACTIVE")
                        .idempotencyKey("SEED-SUP-5")
                        .createdAt(LocalDateTime.of(2026, 11, 1, 8, 50))
                        .build(),
                Supplier.builder()
                        .name("Iberia Supply Chain SL")
                        .taxId("ES-NIF-B90128374")
                        .country("Espagne")
                        .bankAccount("ES91 2100 0418 4502 0005 1332")
                        .status("BLOCKED")
                        .idempotencyKey("SEED-SUP-6")
                        .createdAt(LocalDateTime.of(2026, 11, 8, 10, 12))
                        .build()
        );

        supplierRepository.saveAll(seeds);
        log.info("[Seed] {} fournisseurs MVP initialisés dans supplier_db.", seeds.size());
    }
}
