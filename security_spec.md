# ZARAF FOOD Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Admin Authority**: Only verified accounts (`email_verified == true`) matching the bootstrap owner/admin emails (`arafatsunnythree@gmail.com`, `aliasraf0162@gmail.com`) or an active document in `/adminUsers/{uid}` may access admin-only collections (`adminUsers`, `roles`, `inventoryMovements`, `suppliers`, `purchases`, `expenses`, `shipments`, `auditLogs`) or modify catalog/CMS/order statuses.
2. **PII Isolation**: Customer PII (`users`, `userAddresses`, `orders`) is never readable via blanket `isSignedIn()` or unauthenticated `list`. Public order tracking reads `/orderTracking/{orderNumber}` strictly via `get` (no `list`), and `/orderTracking` contains zero PII (no name, phone, email, or street address).
3. **Price & Payment Integrity**: Customers and guests cannot modify `products` prices/stock, cannot create an order with pre-set `paymentStatus: 'paid'` or `status: 'Delivered'`, and cannot overwrite `orders` totals or status after submission.
4. **Validation Blueprints & Temporal Integrity**: Every `create` and `update` passes a dedicated `isValid[Entity]` validator enforcing required keys, allowed keys (`hasOnly`), type safety, string `.size()` bounds, and server timestamps (`request.time`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Email Spoof**: User with `email: 'arafatsunnythree@gmail.com'` and `email_verified: false` attempts to read `/orders` or write `/products`. -> `PERMISSION_DENIED`.
2. **Self-Privilege Escalation on Signup**: User creates `/users/{uid}` or `/adminUsers/{uid}` attempting to grant `role: 'Super Admin'` or `active: true`. -> `PERMISSION_DENIED`.
3. **Ghost Field Shadow Update**: Authenticated user updates `/userAddresses/{id}` with an extra undocumented field `isAdminApproved: true`. -> `PERMISSION_DENIED`.
4. **Order Status Shortcutting on Create**: Guest or customer submits `/orders/{id}` with `status: 'Delivered'` or `paymentStatus: 'paid'`. -> `PERMISSION_DENIED`.
5. **Customer Tampering with Product Price/Stock**: Authenticated customer attempts `updateDoc` on `/products/{id}` changing `salePrice` to `1` or `stock` to `999`. -> `PERMISSION_DENIED`.
6. **PII Blanket Listing**: Authenticated customer executes `getDocs(collection(db, 'orders'))` without `where('userId', '==', uid)`. -> `PERMISSION_DENIED`.
7. **Cross-User Order Read**: Customer A executes `getDoc(doc(db, 'orders', customerBOrderId))`. -> `PERMISSION_DENIED`.
8. **Order Tracking Enumeration**: Unauthenticated user executes `getDocs(collection(db, 'orderTracking'))` (`list`). -> `PERMISSION_DENIED`.
9. **ID Poisoning Attack**: Attacker creates `/products/{1500_char_id}` or invalid characters `$bad/id`. -> `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: Attacker creates `/productReviews/{id}` with backdated `createdAt` instead of `serverTimestamp()`. -> `PERMISSION_DENIED`.
11. **Review Auto-Approval Bypass**: Customer submits `/productReviews/{id}` with `status: 'approved'` instead of `status: 'pending'`. -> `PERMISSION_DENIED`.
12. **Audit Log Tampering**: Admin attempts to `update` or `delete` an existing `/auditLogs/{logId}` entry. -> `PERMISSION_DENIED`.
