package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.Supplier;
import com.kaknnea.pos.dto.SupplierDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.repository.SupplierRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class SupplierService {
    private final SupplierRepository supplierRepository;

    public SupplierService(SupplierRepository supplierRepository) {
        this.supplierRepository = supplierRepository;
    }

    public List<SupplierDtos.SupplierResponse> list() {
        return supplierRepository.findAll().stream().map(this::toResponse).collect(Collectors.toList());
    }

    public SupplierDtos.SupplierResponse create(SupplierDtos.SupplierRequest request) {
        Supplier supplier = new Supplier();
        supplier.setName(request.getName());
        supplier.setPhone(request.getPhone());
        supplier.setEmail(request.getEmail());
        supplier.setAddress(request.getAddress());
        return toResponse(supplierRepository.save(supplier));
    }

    public SupplierDtos.SupplierResponse update(Long id, SupplierDtos.SupplierRequest request) {
        Supplier supplier = supplierRepository.findById(id).orElseThrow(() -> new ApiException("Supplier not found"));
        supplier.setName(request.getName());
        supplier.setPhone(request.getPhone());
        supplier.setEmail(request.getEmail());
        supplier.setAddress(request.getAddress());
        return toResponse(supplierRepository.save(supplier));
    }

    private SupplierDtos.SupplierResponse toResponse(Supplier supplier) {
        SupplierDtos.SupplierResponse resp = new SupplierDtos.SupplierResponse();
        resp.setId(supplier.getId());
        resp.setName(supplier.getName());
        resp.setPhone(supplier.getPhone());
        resp.setEmail(supplier.getEmail());
        resp.setAddress(supplier.getAddress());
        return resp;
    }
}
