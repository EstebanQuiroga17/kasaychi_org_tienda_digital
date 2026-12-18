import type { BankAccountInfo } from '../types/store';

/**
 * Cuentas bancarias/cooperativas oficiales de la Comunidad Kasaychi
 * para pagos por transferencia o depósito en el Checkout.
 */
export const BANK_ACCOUNTS: BankAccountInfo[] = [
  {
    id: 'bank-pichincha',
    bankName: 'Banco Pichincha',
    accountType: 'Cuenta de Ahorros',
    accountNumber: '2208491035',
    beneficiaryName: 'Comunidad Indígena Kasaychi - Inti Churi',
    beneficiaryId: '0290018472001',
    notificationEmail: 'pedidos@kasaychi.org',
  },
  {
    id: 'bank-coop-guaranda',
    bankName: 'Cooperativa Jardín Azuayo / Mushuc Runa',
    accountType: 'Cuenta de Ahorros',
    accountNumber: '40100928371',
    beneficiaryName: 'Asociación de Productores Inti Churi Kasaychi',
    beneficiaryId: '0290018472001',
    notificationEmail: 'pedidos@kasaychi.org',
  },
];
