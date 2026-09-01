// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Kitchen Display';

  @override
  String get commonRequired => 'Required';

  @override
  String get loginTitle => 'Kitchen Display';

  @override
  String get loginSubtitle => 'Sign in with your staff account to continue.';

  @override
  String get loginEmailLabel => 'Email';

  @override
  String get loginPasswordLabel => 'Password';

  @override
  String get loginButton => 'Log In';

  @override
  String get loginFailedPrefix => 'Login failed';

  @override
  String get kitchenLogout => 'Log out';

  @override
  String get kitchenPrinterSettings => 'Kitchen printer settings';

  @override
  String get kitchenPrintTicket => 'Print Ticket';

  @override
  String get kitchenAccountSettings => 'Account settings';

  @override
  String get commonCancel => 'Cancel';

  @override
  String get accountSettingsTitle => 'Account';

  @override
  String get myAccountNameLabel => 'Name';

  @override
  String get myAccountEmailLabel => 'Email';

  @override
  String get myAccountRoleLabel => 'Role';

  @override
  String get changePasswordSectionTitle => 'Change Password';

  @override
  String get changePasswordCurrentLabel => 'Current Password';

  @override
  String get changePasswordNewLabel => 'New Password';

  @override
  String get changePasswordConfirmLabel => 'Confirm New Password';

  @override
  String get changePasswordMismatch => 'New passwords do not match';

  @override
  String get changePasswordSuccess => 'Password changed successfully';

  @override
  String get changePasswordSubmitButton => 'Update Password';

  @override
  String get statusWaiting => 'Waiting';

  @override
  String get statusCooking => 'Cooking';

  @override
  String get statusFinished => 'Finished';

  @override
  String get actionStartCooking => 'Start Cooking';

  @override
  String get actionFinish => 'Finish';

  @override
  String get ticketNoTickets => 'No tickets';

  @override
  String ticketTable(String table) {
    return 'Table $table';
  }

  @override
  String get ticketTakeaway => 'Takeaway';

  @override
  String get ticketNote => 'Note';

  @override
  String ticketQuantityShort(String qty) {
    return '${qty}x';
  }

  @override
  String get languageEnglish => 'English';

  @override
  String get languageKhmer => 'Khmer';
}
