package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.Customer;
import com.kaknnea.pos.domain.CustomerCreditAccount;
import com.kaknnea.pos.dto.CustomerDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.mapper.CustomerMapper;
import com.kaknnea.pos.repository.CustomerCreditAccountRepository;
import com.kaknnea.pos.repository.CustomerRepository;
import com.kaknnea.pos.repository.SaleRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class CustomerService {
    private final CustomerRepository customerRepository;
    private final CustomerMapper customerMapper;
    private final SaleRepository saleRepository;
    private final CustomerCreditAccountRepository creditAccountRepository;

    public CustomerService(CustomerRepository customerRepository, CustomerMapper customerMapper,
            SaleRepository saleRepository, CustomerCreditAccountRepository creditAccountRepository) {
        this.customerRepository = customerRepository;
        this.customerMapper = customerMapper;
        this.saleRepository = saleRepository;
        this.creditAccountRepository = creditAccountRepository;
    }

    public List<CustomerDtos.CustomerResponse> list() {
        return customerRepository.findAll().stream().map(customerMapper::toResponse).collect(Collectors.toList());
    }

    public CustomerDtos.CustomerResponse getById(Long id) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new ApiException("Customer not found"));
        return customerMapper.toResponse(customer);
    }

    public CustomerDtos.CustomerResponse create(CustomerDtos.CustomerRequest request) {
        Customer customer = new Customer();
        customer.setType(request.getType());
        customer.setNameEn(request.getNameEn());
        customer.setNameKm(request.getNameKm());
        customer.setPhone(request.getPhone());
        customer.setCreditLimit(request.getCreditLimit());
        Customer saved = customerRepository.save(customer);
        ensureCreditAccount(saved);
        return customerMapper.toResponse(saved);
    }

    public CustomerDtos.CustomerResponse update(Long id, CustomerDtos.CustomerRequest request) {
        Customer customer = customerRepository.findById(id).orElseThrow(() -> new ApiException("Customer not found"));
        customer.setType(request.getType());
        customer.setNameEn(request.getNameEn());
        customer.setNameKm(request.getNameKm());
        customer.setPhone(request.getPhone());
        customer.setCreditLimit(request.getCreditLimit());
        Customer saved = customerRepository.save(customer);
        ensureCreditAccount(saved);
        return customerMapper.toResponse(saved);
    }

    public void delete(Long id) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new ApiException("Customer not found"));
        customerRepository.delete(customer);
    }

    private void ensureCreditAccount(Customer customer) {
        CustomerCreditAccount account = creditAccountRepository.findByCustomerId(customer.getId()).orElse(null);
        if (account == null) {
            account = new CustomerCreditAccount();
            account.setCustomer(customer);
        }
        account.setCreditLimit(customer.getCreditLimit());
        account.setBalance(customer.getCreditBalance());
        creditAccountRepository.save(account);
    }

    public List<CustomerDtos.CustomerSaleResponse> history(Long customerId) {
        return saleRepository.findByCustomerId(customerId).stream().map(sale -> {
            CustomerDtos.CustomerSaleResponse resp = new CustomerDtos.CustomerSaleResponse();
            resp.setSaleId(sale.getId());
            resp.setStatus(sale.getStatus());
            resp.setCreatedAt(sale.getCreatedAt() != null ? sale.getCreatedAt().toString() : null);
            resp.setGrandTotal(sale.getGrandTotal());
            resp.setPaidAmount(sale.getPaidAmount());
            return resp;
        }).collect(Collectors.toList());
    }
}
