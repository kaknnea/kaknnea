package com.kaknnea.pos.service;

import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;

@Service
public class PdfService {
    public byte[] renderHtmlToPdf(String html) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            PdfRendererBuilder builder = new PdfRendererBuilder();
            registerOptionalFont(builder);
            builder.withHtmlContent(html, null);
            builder.toStream(out);
            builder.run();
            return out.toByteArray();
        } catch (Exception e) {
            throw new RuntimeException("Failed to render PDF", e);
        }
    }

    private void registerOptionalFont(PdfRendererBuilder builder) {
        String fontPath = System.getenv("PDF_KHMER_FONT_PATH");
        if (fontPath == null || fontPath.isBlank()) {
            registerClasspathFont(builder, "/fonts/NotoSansKhmer-Regular.ttf");
            registerClasspathFont(builder, "/fonts/NotoSansKhmer-Medium.ttf");
            registerClasspathFont(builder, "/fonts/NotoSansKhmer-Bold.ttf");
            return;
        }
        File fontFile = new File(fontPath);
        if (!fontFile.exists()) {
            return;
        }
        builder.useFont(fontFile, "KhmerFallback");
    }

    private void registerClasspathFont(PdfRendererBuilder builder, String resourcePath) {
        try (InputStream in = PdfService.class.getResourceAsStream(resourcePath)) {
            if (in == null) {
                return;
            }
            File temp = File.createTempFile("khmer-font-", ".ttf");
            temp.deleteOnExit();
            Files.copy(in, temp.toPath(), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
            builder.useFont(temp, "KhmerFallback");
        } catch (IOException ignored) {
            // Ignore font loading errors and fall back to system fonts
        }
    }
}
