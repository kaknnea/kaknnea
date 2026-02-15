package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.*;
import com.kaknnea.pos.dto.PaymentDtos;
import com.kaknnea.pos.repository.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@Transactional
public class PaymentService {

    @Autowired
    private PaymentRepository paymentRepository;

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private CartRepository cartRepository;

    @Autowired
    private CustomerRepository customerRepository;

    @Autowired
    private StoreRepository storeRepository;

    @Autowired
    private CustomerCreditAccountRepository creditAccountRepository;

    // Create payment from cart
    public PaymentDtos.PaymentResponse createPayment(PaymentDtos.CreatePaymentRequest request) {
        request.validate();

        Cart cart = cartRepository.findById(request.getCartId())
                .orElseThrow(() -> new RuntimeException("Cart not found with ID: " + request.getCartId()));

        if (!cart.isActive()) {
            throw new RuntimeException("Cannot create payment for inactive cart");
        }

        if (cart.getItems().isEmpty()) {
            throw new RuntimeException("Cannot create payment for empty cart");
        }

        // Create new payment
        Payment payment = Payment.builder()
                .cart(cart)
                .customer(cart.getCustomer())
                .store(cart.getStore())
                .amount(cart.getTotalAmount())
                .currency("USD")
                .status(Payment.PaymentStatus.PENDING)
                .paymentMethod(Payment.PaymentMethod.valueOf(request.getPaymentMethod()))
                .referenceNumber(generateReferenceNumber())
                .notes(request.getNotes())
                .build();

        Payment savedPayment = paymentRepository.save(payment);
        log.info("Created payment with ID: {} for cart: {}", savedPayment.getId(), cart.getId());

        return mapPaymentToResponse(savedPayment);
    }

    // Get payment by ID
    public PaymentDtos.PaymentResponse getPayment(Long paymentId) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new RuntimeException("Payment not found with ID: " + paymentId));

        return mapPaymentToResponse(payment);
    }

    // Get payment by cart
    public PaymentDtos.PaymentResponse getPaymentByCart(Long cartId) {
        Payment payment = paymentRepository.findByCartId(cartId)
                .orElseThrow(() -> new RuntimeException("Payment not found for cart ID: " + cartId));

        return mapPaymentToResponse(payment);
    }

    // Get payment status
    public PaymentDtos.PaymentStatusResponse getPaymentStatus(Long paymentId) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new RuntimeException("Payment not found with ID: " + paymentId));

        return PaymentDtos.PaymentStatusResponse.builder()
                .paymentId(payment.getId())
                .status(payment.getStatus().name())
                .statusDisplay(payment.getStatus().getDisplayName())
                .isCompleted(payment.isCompleted())
                .isFailed(payment.isFailed())
                .errorMessage(payment.getErrorMessage())
                .failureReason(payment.getFailureReason())
                .transactions(mapTransactionsToResponses(payment.getTransactions()))
                .updatedAt(payment.getUpdatedAt())
                .build();
    }

    // Process payment
    @Transactional
    public PaymentDtos.PaymentResponse processPayment(PaymentDtos.ProcessPaymentRequest request) {
        request.validate();

        Payment payment = paymentRepository.findById(request.getPaymentId())
                .orElseThrow(() -> new RuntimeException("Payment not found with ID: " + request.getPaymentId()));

        if (!payment.isPending()) {
            throw new RuntimeException("Payment is not in pending status: " + payment.getStatus());
        }

        payment.markAsProcessing();

        try {
            // Create authorization transaction
            Transaction authTransaction = Transaction.builder()
                    .payment(payment)
                    .transactionType(Transaction.TransactionType.AUTHORIZATION)
                    .amount(payment.getAmount())
                    .status(Transaction.TransactionStatus.PENDING)
                    .processorName("Payment Gateway")
                    .notes(request.getNotes())
                    .build();

            authTransaction = transactionRepository.save(authTransaction);

            // Simulate gateway processing (replace with real gateway integration)
            authTransaction.setGatewayTransactionId(generateTransactionId());
            authTransaction.setAuthCode(generateAuthCode());
            authTransaction.setLastFourDigits(maskCardNumber(request.getCardToken()));
            authTransaction.setCardBrand("Visa");
            authTransaction.markAsSuccess();

            transactionRepository.save(authTransaction);

            // Create capture transaction
            Transaction captureTransaction = Transaction.builder()
                    .payment(payment)
                    .transactionType(Transaction.TransactionType.CAPTURE)
                    .amount(payment.getAmount())
                    .status(Transaction.TransactionStatus.SUCCESS)
                    .gatewayTransactionId(authTransaction.getGatewayTransactionId())
                    .processorName("Payment Gateway")
                    .build();

            transactionRepository.save(captureTransaction);

            // Mark payment as completed
            payment.markAsCompleted(authTransaction.getGatewayTransactionId());
            paymentRepository.save(payment);

            log.info("Successfully processed payment ID: {}", payment.getId());
            return mapPaymentToResponse(payment);

        } catch (Exception e) {
            payment.markAsFailed(e.getMessage());
            paymentRepository.save(payment);
            log.error("Failed to process payment ID: {}", payment.getId(), e);
            throw new RuntimeException("Payment processing failed: " + e.getMessage());
        }
    }

    // Refund payment
    @Transactional
    public PaymentDtos.PaymentResponse refundPayment(PaymentDtos.RefundPaymentRequest request) {
        request.validate();

        Payment payment = paymentRepository.findById(request.getPaymentId())
                .orElseThrow(() -> new RuntimeException("Payment not found with ID: " + request.getPaymentId()));

        if (!payment.isRefundable()) {
            throw new RuntimeException("Payment cannot be refunded in status: " + payment.getStatus());
        }

        try {
            // Create refund transaction
            Transaction refundTransaction = Transaction.builder()
                    .payment(payment)
                    .transactionType(Transaction.TransactionType.REFUND)
                    .amount(request.getRefundAmount())
                    .status(Transaction.TransactionStatus.SUCCESS)
                    .gatewayTransactionId(generateTransactionId())
                    .processorName("Payment Gateway")
                    .notes(request.getReason())
                    .build();

            transactionRepository.save(refundTransaction);

            // Mark payment as refunded if full refund
            if (request.getRefundAmount().compareTo(payment.getAmount()) >= 0) {
                payment.markAsRefunded();
            }

            paymentRepository.save(payment);
            log.info("Successfully refunded payment ID: {}", payment.getId());

            return mapPaymentToResponse(payment);

        } catch (Exception e) {
            log.error("Failed to refund payment ID: {}", payment.getId(), e);
            throw new RuntimeException("Payment refund failed: " + e.getMessage());
        }
    }

    // Get customer payments
    public PaymentDtos.PaymentListResponse getCustomerPayments(Long customerId) {
        List<Payment> payments = paymentRepository.findByCustomerId(customerId);

        return PaymentDtos.PaymentListResponse.builder()
                .payments(payments.stream().map(this::mapPaymentToResponse).collect(Collectors.toList()))
                .totalCount(payments.size())
                .pageNumber(1)
                .pageSize(payments.size())
                .build();
    }

    // Get payments by status
    public PaymentDtos.PaymentListResponse getPaymentsByStatus(Payment.PaymentStatus status) {
        List<Payment> payments = paymentRepository.findByStatus(status);

        return PaymentDtos.PaymentListResponse.builder()
                .payments(payments.stream().map(this::mapPaymentToResponse).collect(Collectors.toList()))
                .totalCount(payments.size())
                .pageNumber(1)
                .pageSize(payments.size())
                .build();
    }

    // Get payment statistics
    public PaymentDtos.PaymentListResponse getDailyPayments() {
        LocalDateTime startOfDay = LocalDateTime.now().withHour(0).withMinute(0).withSecond(0);
        LocalDateTime endOfDay = LocalDateTime.now().withHour(23).withMinute(59).withSecond(59);

        List<Payment> payments = paymentRepository.findByStatusAndDateRange(
                Payment.PaymentStatus.COMPLETED,
                startOfDay,
                endOfDay);

        return PaymentDtos.PaymentListResponse.builder()
                .payments(payments.stream().map(this::mapPaymentToResponse).collect(Collectors.toList()))
                .totalCount(payments.size())
                .pageNumber(1)
                .pageSize(payments.size())
                .build();
    }

    // Helper methods
    public PaymentDtos.PaymentResponse recordCustomerRepayment(Long customerId,
            com.kaknnea.pos.dto.CustomerDtos.CustomerRepaymentRequest request) {
        if (request.getAmount() == null || request.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new RuntimeException("Repayment amount must be greater than zero");
        }
        if (request.getPaymentMethod() == null || request.getPaymentMethod().isBlank()) {
            throw new RuntimeException("Payment method is required");
        }

        Customer customer = customerRepository.findById(customerId)
                .orElseThrow(() -> new RuntimeException("Customer not found with ID: " + customerId));

        Store store = null;
        if (request.getStoreId() != null) {
            store = storeRepository.findById(request.getStoreId())
                    .orElseThrow(() -> new RuntimeException("Store not found with ID: " + request.getStoreId()));
        } else {
            store = storeRepository.findAll().stream().findFirst()
                    .orElseThrow(() -> new RuntimeException("No store configured for repayments"));
        }

        Payment.PaymentMethod method = Payment.PaymentMethod.valueOf(request.getPaymentMethod().trim().toUpperCase());
        Payment payment = Payment.builder()
                .cart(null)
                .customer(customer)
                .store(store)
                .amount(request.getAmount())
                .currency("USD")
                .status(Payment.PaymentStatus.COMPLETED)
                .paymentMethod(method)
                .referenceNumber(generateReferenceNumber())
                .notes(request.getNotes())
                .build();

        Payment savedPayment = paymentRepository.save(payment);

        Transaction capture = Transaction.builder()
                .payment(savedPayment)
                .transactionType(Transaction.TransactionType.CAPTURE)
                .amount(savedPayment.getAmount())
                .status(Transaction.TransactionStatus.SUCCESS)
                .processorName("Manual")
                .notes(request.getNotes())
                .build();
        transactionRepository.save(capture);

        BigDecimal currentBalance = customer.getCreditBalance() == null ? BigDecimal.ZERO : customer.getCreditBalance();
        BigDecimal nextBalance = currentBalance.subtract(savedPayment.getAmount());
        if (nextBalance.compareTo(BigDecimal.ZERO) < 0) {
            nextBalance = BigDecimal.ZERO;
        }
        customer.setCreditBalance(nextBalance);
        customerRepository.save(customer);

        CustomerCreditAccount account = creditAccountRepository.findByCustomerId(customerId).orElse(null);
        if (account != null) {
            account.setBalance(nextBalance);
            account.setCreditLimit(customer.getCreditLimit());
            creditAccountRepository.save(account);
        }

        return mapPaymentToResponse(savedPayment);
    }

    private PaymentDtos.PaymentResponse mapPaymentToResponse(Payment payment) {
        Long cartId = payment.getCart() != null ? payment.getCart().getId() : null;
        Long customerId = payment.getCustomer() != null ? payment.getCustomer().getId() : null;
        Long storeId = payment.getStore() != null ? payment.getStore().getId() : null;
        return PaymentDtos.PaymentResponse.builder()
                .id(payment.getId())
                .cartId(cartId)
                .customerId(customerId)
                .storeId(storeId)
                .amount(payment.getAmount())
                .currency(payment.getCurrency())
                .status(payment.getStatus().name())
                .paymentMethod(payment.getPaymentMethod() != null ? payment.getPaymentMethod().getDisplayName() : null)
                .transactionId(payment.getTransactionId())
                .referenceNumber(payment.getReferenceNumber())
                .errorMessage(payment.getErrorMessage())
                .failureReason(payment.getFailureReason())
                .notes(payment.getNotes())
                .createdAt(payment.getCreatedAt())
                .updatedAt(payment.getUpdatedAt())
                .createdBy(payment.getCreatedBy())
                .transactions(mapTransactionsToResponses(payment.getTransactions()))
                .build();
    }

    private List<PaymentDtos.TransactionResponse> mapTransactionsToResponses(List<Transaction> transactions) {
        if (transactions == null || transactions.isEmpty()) {
            return List.of();
        }

        return transactions.stream()
                .map(t -> PaymentDtos.TransactionResponse.builder()
                        .id(t.getId())
                        .paymentId(t.getPayment().getId())
                        .transactionType(t.getTransactionType().name())
                        .amount(t.getAmount())
                        .status(t.getStatus().name())
                        .gatewayTransactionId(t.getGatewayTransactionId())
                        .gatewayResponseCode(t.getGatewayResponseCode())
                        .gatewayResponseMessage(t.getGatewayResponseMessage())
                        .processorName(t.getProcessorName())
                        .lastFourDigits(t.getLastFourDigits())
                        .cardBrand(t.getCardBrand())
                        .authCode(t.getAuthCode())
                        .notes(t.getNotes())
                        .transactionDate(t.getTransactionDate())
                        .createdAt(t.getCreatedAt())
                        .createdBy(t.getCreatedBy())
                        .build())
                .collect(Collectors.toList());
    }

    private String generateReferenceNumber() {
        return "PAY-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }

    private String generateTransactionId() {
        return UUID.randomUUID().toString();
    }

    private String generateAuthCode() {
        return String.format("%06d", (int) (Math.random() * 999999));
    }

    private String maskCardNumber(String cardToken) {
        if (cardToken != null && cardToken.length() >= 4) {
            return cardToken.substring(cardToken.length() - 4);
        }
        return "****";
    }
}
