import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/product_service.dart';

/// Records GETs and answers with canned bodies — or throws, to model an
/// unreachable backend.
class _FakeApi extends ApiService {
  final List<String> gets = [];
  Map<String, dynamic> body = const {};
  bool fail = false;

  @override
  Future<T> get<T>(
    final String path, {
    final Map<String, dynamic>? queryParameters,
    final T Function(Object? data)? fromJson,
  }) async {
    gets.add(path);
    if (fail) throw Exception('backend unreachable');
    return body as T;
  }
}

/// Independent EAN-13 check: weights 1,3,1,3… over the first 12 digits.
bool _validEan13(String code) {
  if (!RegExp(r'^\d{13}$').hasMatch(code)) return false;
  var sum = 0;
  for (var i = 0; i < 12; i++) {
    final d = int.parse(code[i]);
    sum += i.isEven ? d : d * 3;
  }
  return int.parse(code[12]) == (10 - sum % 10) % 10;
}

void main() {
  group('ApiProductService (real backend)', () {
    test('generateSku asks the backend, which verifies uniqueness', () async {
      final api = _FakeApi()..body = {'sku': 'SKU-ABC123'};
      final sku = await ApiProductService(api).generateSku();
      expect(sku, 'SKU-ABC123');
      expect(api.gets, ['/api/products/generate-sku']);
    });

    test('generateBarcode asks the backend', () async {
      final api = _FakeApi()..body = {'barcode': '4006381333931'};
      final code = await ApiProductService(api).generateBarcode();
      expect(code, '4006381333931');
      expect(api.gets, ['/api/products/generate-barcode']);
    });
  });

  group('DemoProductService (no backend to check uniqueness against)', () {
    test('generateSku is SKU- plus 6 unambiguous characters', () async {
      final sku = await DemoProductService().generateSku();
      expect(sku, matches(RegExp(r'^SKU-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$')));
      // The alphabet leaves out look-alikes (0/O, 1/I) so a printed SKU is
      // never misread.
      expect(sku.substring(4), isNot(matches(RegExp(r'[01IO]'))));
    });

    test('generateSku does not repeat across calls', () async {
      final service = DemoProductService();
      final skus = {for (var i = 0; i < 50; i++) await service.generateSku()};
      expect(skus.length, greaterThan(45));
    });

    test('generateBarcode is always a valid EAN-13 (correct check digit)', () async {
      final service = DemoProductService();
      for (var i = 0; i < 200; i++) {
        final code = await service.generateBarcode();
        expect(_validEan13(code), isTrue, reason: code);
      }
    });

    test('the check-digit validator here really rejects a wrong digit', () {
      // Guards the test helper itself: a valid code with the last digit bumped.
      expect(_validEan13('4006381333931'), isTrue);
      expect(_validEan13('4006381333932'), isFalse);
    });
  });

  group('productServiceProvider (API with demo fallback for reads)', () {
    test('generation goes to the API and does NOT silently fall back to a '
        'demo value when the backend is down — the error surfaces', () async {
      final api = _FakeApi()..fail = true;
      final container = ProviderContainer(
        overrides: [apiServiceProvider.overrideWithValue(api)],
      );
      addTearDown(container.dispose);
      final service = container.read(productServiceProvider);

      await expectLater(service.generateSku(), throwsException);
      await expectLater(service.generateBarcode(), throwsException);
    });

    test('generation returns the backend value when it is up', () async {
      final api = _FakeApi()..body = {'sku': 'SKU-ZZZ999', 'barcode': '5901234123457'};
      final container = ProviderContainer(
        overrides: [apiServiceProvider.overrideWithValue(api)],
      );
      addTearDown(container.dispose);
      final service = container.read(productServiceProvider);

      expect(await service.generateSku(), 'SKU-ZZZ999');
      expect(await service.generateBarcode(), '5901234123457');
    });
  });
}
