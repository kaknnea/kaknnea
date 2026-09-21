import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/services/printing/print_typography.dart';

const _key = 'print_font_scale_offset';

Future<void> _settle() => Future<void>.delayed(Duration.zero);

ProviderContainer _container() {
  final c = ProviderContainer();
  addTearDown(c.dispose);
  return c;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('starts at 0 when nothing was saved', () async {
    SharedPreferences.setMockInitialValues({});
    final c = _container();

    expect(c.read(printFontScaleOffsetProvider), 0);
    await _settle();
    expect(c.read(printFontScaleOffsetProvider), 0);
  });

  test('a saved offset is restored on the next launch — the cashier who '
      'bumped the text size does not redo it every session', () async {
    SharedPreferences.setMockInitialValues({_key: 3.0});
    final c = _container();

    c.read(printFontScaleOffsetProvider); // creates the notifier
    await _settle();
    await _settle();

    expect(c.read(printFontScaleOffsetProvider), 3);
  });

  test('adjust() changes the offset AND persists it', () async {
    SharedPreferences.setMockInitialValues({});
    final c = _container();
    final notifier = c.read(printFontScaleOffsetProvider.notifier);
    await _settle();

    notifier.adjust(2);
    notifier.adjust(1);
    await _settle();
    await _settle();

    expect(c.read(printFontScaleOffsetProvider), 3);
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getDouble(_key), 3);
  });

  test('adjust() is clamped to the supported range in both directions',
      () async {
    SharedPreferences.setMockInitialValues({});
    final c = _container();
    final notifier = c.read(printFontScaleOffsetProvider.notifier);
    await _settle();

    notifier.adjust(1000);
    expect(c.read(printFontScaleOffsetProvider), kPrintFontScaleMax);
    notifier.adjust(-1000);
    expect(c.read(printFontScaleOffsetProvider), kPrintFontScaleMin);

    await _settle();
    await _settle();
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getDouble(_key), kPrintFontScaleMin,
        reason: 'the clamped value is what is stored');
  });

  test('a corrupt/out-of-range stored value is clamped on load instead of '
      'producing an unreadable layout', () async {
    SharedPreferences.setMockInitialValues({_key: 99.0});
    final c = _container();
    c.read(printFontScaleOffsetProvider);
    await _settle();
    await _settle();
    expect(c.read(printFontScaleOffsetProvider), kPrintFontScaleMax);

    SharedPreferences.setMockInitialValues({_key: -50.0});
    final c2 = _container();
    c2.read(printFontScaleOffsetProvider);
    await _settle();
    await _settle();
    expect(c2.read(printFontScaleOffsetProvider), kPrintFontScaleMin);
  });

  test('reset() returns to 0 and persists it', () async {
    SharedPreferences.setMockInitialValues({_key: 5.0});
    final c = _container();
    final notifier = c.read(printFontScaleOffsetProvider.notifier);
    await _settle();
    await _settle();
    expect(c.read(printFontScaleOffsetProvider), 5);

    notifier.reset();
    await _settle();
    await _settle();

    expect(c.read(printFontScaleOffsetProvider), 0);
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getDouble(_key), 0);
  });

  test('a container disposed while the saved value is still loading does '
      'not throw', () async {
    SharedPreferences.setMockInitialValues({_key: 4.0});
    final c = ProviderContainer();
    c.read(printFontScaleOffsetProvider);
    c.dispose(); // before the SharedPreferences round trip completes

    // The load resumes after disposal; it must bail out quietly.
    await _settle();
    await _settle();
  });
}
