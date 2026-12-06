/**
 * Firestore Security Rules Test Specification (Dirty Dozen Verification)
 * Run against Firebase Rules Emulator (`firebase emulators:start --only firestore`)
 * when testing locally with @firebase/rules-unit-testing.
 */

export interface DirtyDozenCase {
  id: string;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  description: string;
}

export const DIRTY_DOZEN_TEST_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    name: 'Unverified Admin Email Spoof',
    collectionPath: 'products/sample_honey',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Rejects admin email when email_verified is false.',
  },
  {
    id: 'DD-02',
    name: 'Self-Privilege Escalation on AdminUsers',
    collectionPath: 'adminUsers/attacker_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Non-admin cannot create an adminUsers record for themselves.',
  },
  {
    id: 'DD-03',
    name: 'Shadow Ghost Field on UserAddress',
    collectionPath: 'userAddresses/addr_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Rejects undocumented fields via hasOnly() key allowlist.',
  },
  {
    id: 'DD-04',
    name: 'Order Status Shortcutting on Create',
    collectionPath: 'orders/ord_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Order creation must start at status Pending and paymentStatus pending.',
  },
  {
    id: 'DD-05',
    name: 'Customer Product Price Tampering',
    collectionPath: 'products/prod_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Only verified admins can modify products.',
  },
  {
    id: 'DD-06',
    name: 'PII Blanket Order Listing',
    collectionPath: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Rejects unscoped list query on orders by non-admin.',
  },
  {
    id: 'DD-07',
    name: 'Cross-User Order Read',
    collectionPath: 'orders/other_user_order',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'Customer A cannot read Customer B order document.',
  },
  {
    id: 'DD-08',
    name: 'OrderTracking Enumeration',
    collectionPath: 'orderTracking',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Public orderTracking supports single-document get only, never list.',
  },
  {
    id: 'DD-09',
    name: 'Document ID Poisoning',
    collectionPath: 'products/' + 'a'.repeat(200),
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'isValidId enforces <= 128 chars and ^[a-zA-Z0-9_-]+$.',
  },
  {
    id: 'DD-10',
    name: 'Client Timestamp Forgery',
    collectionPath: 'productReviews/rev_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'createdAt and updatedAt must equal server request.time.',
  },
  {
    id: 'DD-11',
    name: 'Review Auto-Approval Bypass',
    collectionPath: 'productReviews/rev_2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Customer-submitted reviews must enter with status == pending.',
  },
  {
    id: 'DD-12',
    name: 'Audit Log Mutation',
    collectionPath: 'auditLogs/log_1',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    description: 'Audit logs are strictly append-only and immutable.',
  },
];
