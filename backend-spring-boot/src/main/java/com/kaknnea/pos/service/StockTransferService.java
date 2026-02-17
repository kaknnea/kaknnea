package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.*;
import com.kaknnea.pos.dto.TransferDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class StockTransferService {
    private final StockTransferRepository stockTransferRepository;
    private final StoreRepository storeRepository;
    private final ProductRepository productRepository;
    private final StockItemRepository stockItemRepository;
    private final StockMovementRepository stockMovementRepository;

    public StockTransferService(StockTransferRepository stockTransferRepository,
                                StoreRepository storeRepository,
                                ProductRepository productRepository,
                                StockItemRepository stockItemRepository,
                                StockMovementRepository stockMovementRepository) {
        this.stockTransferRepository = stockTransferRepository;
        this.storeRepository = storeRepository;
        this.productRepository = productRepository;
        this.stockItemRepository = stockItemRepository;
        this.stockMovementRepository = stockMovementRepository;
    }

    public List<TransferDtos.TransferResponse> list() {
        return stockTransferRepository.findAll().stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional
    public TransferDtos.TransferResponse create(TransferDtos.TransferCreateRequest request) {
        Store fromStore = storeRepository.findById(request.getFromStoreId())
                .orElseThrow(() -> new ApiException("From store not found"));
        Store toStore = storeRepository.findById(request.getToStoreId())
                .orElseThrow(() -> new ApiException("To store not found"));
        StockTransfer transfer = new StockTransfer();
        transfer.setFromStore(fromStore);
        transfer.setToStore(toStore);
        transfer.setStatus("DRAFT");
        transfer.setLines(request.getLines().stream().map(lineReq -> {
            Product product = productRepository.findById(lineReq.getProductId())
                    .orElseThrow(() -> new ApiException("Product not found"));
            StockTransferLine line = new StockTransferLine();
            line.setTransfer(transfer);
            line.setProduct(product);
            line.setQuantity(lineReq.getQuantity());
            return line;
        }).collect(Collectors.toList()));
        return toResponse(stockTransferRepository.save(transfer));
    }

    @Transactional
    public TransferDtos.TransferResponse complete(Long id) {
        StockTransfer transfer = stockTransferRepository.findById(id)
                .orElseThrow(() -> new ApiException("Transfer not found"));
        if (!"DRAFT".equals(transfer.getStatus())) {
            throw new ApiException("Transfer already completed");
        }
        for (StockTransferLine line : transfer.getLines()) {
            StockItem fromStock = stockItemRepository.findByProductIdAndStoreId(line.getProduct().getId(), transfer.getFromStore().getId())
                    .orElseThrow(() -> new ApiException("From store stock missing"));
            StockItem toStock = stockItemRepository.findByProductIdAndStoreId(line.getProduct().getId(), transfer.getToStore().getId())
                    .orElseGet(() -> {
                        StockItem s = new StockItem();
                        s.setProduct(line.getProduct());
                        s.setStore(transfer.getToStore());
                        s.setQuantity(BigDecimal.ZERO);
                        s.setLowStockThreshold(new BigDecimal("5"));
                        return s;
                    });
            BigDecimal newFrom = fromStock.getQuantity().subtract(line.getQuantity());
            if (newFrom.compareTo(BigDecimal.ZERO) < 0) {
                throw new ApiException("Insufficient stock for transfer");
            }
            fromStock.setQuantity(newFrom);
            toStock.setQuantity(toStock.getQuantity().add(line.getQuantity()));
            stockItemRepository.save(fromStock);
            stockItemRepository.save(toStock);

            StockMovement out = new StockMovement();
            out.setProduct(line.getProduct());
            out.setStore(transfer.getFromStore());
            out.setMovementType("TRANSFER_OUT");
            out.setQuantity(line.getQuantity().negate());
            out.setReason("Transfer");
            stockMovementRepository.save(out);

            StockMovement in = new StockMovement();
            in.setProduct(line.getProduct());
            in.setStore(transfer.getToStore());
            in.setMovementType("TRANSFER_IN");
            in.setQuantity(line.getQuantity());
            in.setReason("Transfer");
            stockMovementRepository.save(in);
        }
        transfer.setStatus("COMPLETED");
        return toResponse(stockTransferRepository.save(transfer));
    }

    private TransferDtos.TransferResponse toResponse(StockTransfer transfer) {
        TransferDtos.TransferResponse resp = new TransferDtos.TransferResponse();
        resp.setId(transfer.getId());
        resp.setFromStoreId(transfer.getFromStore().getId());
        resp.setToStoreId(transfer.getToStore().getId());
        resp.setStatus(transfer.getStatus());
        resp.setLines(transfer.getLines().stream().map(line -> {
            TransferDtos.TransferLineResponse lr = new TransferDtos.TransferLineResponse();
            lr.setProductId(line.getProduct().getId());
            lr.setQuantity(line.getQuantity());
            return lr;
        }).collect(Collectors.toList()));
        return resp;
    }
}
