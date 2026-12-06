# ZARAF FOOD (জারাফ ফুড) — Deployment, Firebase & Integration Guide

## 1. Firebase Configuration & Security
- **Database Rules**: `firestore.rules` has been validated with `@firebase/eslint-plugin-security-rules` and deployed to the provisioned Firebase project (`ai-studio-applet-webapp-99bb6`).
- **Storage Rules & Composite Indexes**: `storage.rules` and `firestore.indexes.json` are included in the repository root. Deploy them using Firebase CLI (`firebase deploy --only storage,firestore:indexes`) if you customize indexes or storage outside AI Studio.
- **Authentication Providers**: Ensure **Google Sign-In** and **Email/Password** authentication are enabled in Firebase Console -> Authentication -> Sign-in method.
- **Starter Data Seed**: Sign in at `/admin` using one of the authorized bootstrap administrator accounts (`arafatsunnythree@gmail.com` or `aliasraf0162@gmail.com`) and click **Seed Starter DB** in the top bar to populate starter categories, products, shipping zones, CMS sections, navigation menus, and settings in Firestore.

## 2. Server-Side Environment Variables (Never Expose in Frontend)
Configure these in your server environment / AI Studio Secrets panel (`/.env.example` lists every placeholder):

### Core
- `APP_URL`: Public HTTPS origin of the deployed app (used for payment gateway callbacks and `/sitemap.xml`).

### Payment Gateways (Bangladesh)
- **bKash Tokenized Checkout**: `BKASH_BASE_URL`, `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`
- **Nagad Checkout**: `NAGAD_BASE_URL`, `NAGAD_MERCHANT_ID`, `NAGAD_MERCHANT_PRIVATE_KEY`, `NAGAD_PG_PUBLIC_KEY`
- **SSLCommerz**: `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SANDBOX` (`true` or `false`)

### Bangladesh Courier Integrations (Optional — Manual Tracking Supported)
- **Pathao**: `PATHAO_BASE_URL`, `PATHAO_CLIENT_ID`, `PATHAO_CLIENT_SECRET`, `PATHAO_USERNAME`, `PATHAO_PASSWORD`, `PATHAO_STORE_ID`
- **Steadfast**: `STEADFAST_BASE_URL`, `STEADFAST_API_KEY`, `STEADFAST_SECRET_KEY`
- **RedX**: `REDX_BASE_URL`, `REDX_API_TOKEN`

### Order Notifications (Optional)
- **WhatsApp Cloud API**: `WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`
- **Bangladesh SMS**: `BD_SMS_API_KEY`, `BD_SMS_SENDER_ID`
- **Email (Resend)**: `RESEND_API_KEY`

## 3. Build & Run
- Development: `npm run dev` (starts `server.ts` with Vite middleware on port 3000)
- Production Build: `npm run build`
- Production Start: `npm start`
