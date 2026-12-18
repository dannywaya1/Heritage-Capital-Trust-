# Heritage Capital Trust — USD Online Banking & Executive Custody Platform

Heritage Capital Trust is a full-stack USD-only online banking web application powered by **React 19**, **TypeScript**, **Tailwind CSS v4**, **Firebase Authentication**, **Cloud Firestore**, and an **Express** executive verification gateway.

---

## Core Architecture

- **USD-Only Ledger**: Every deposit, wire/ACH transfer, bill payment, virtual card limit, loan facility, and statement operates strictly in USD (`$`).
- **Real-Time Firestore Synchronization**: Live `onSnapshot` listeners across customer accounts, settled transactions, pending transfers, loan schedules, virtual cards, scheduled payments, notifications, and live client support chat.
- **Eight-Pillar Security Rules (`firestore.rules`)**: Strict ownership checks, explicit field whitelists, immutable audit logs, role-based access (`owner` email + `/admins/{uid}` + `/support_agents/{uid}`), and server-side passcode hashing (`scryptSync` + HMAC tokens in `server.ts`).
- **8-Language Localization & Voice Banking**: Instant translation across English, Spanish, French, German, Arabic (full RTL), Chinese, Portuguese, and Hindi, paired with localized Web Speech API Text-to-Speech and Speech-to-Text commands.
- **Hidden Executive Control Plane**: Triple-clicking the Heritage Capital Trust header brand emblem opens the dual-verified Executive Control Plane (`/admin`).

---

## Environment Configuration

Configure your runtime environment variables (see `.env.example`):

- `GEMINI_API_KEY`: Optional server-side Gemini API key if enabling AI extensions.
- `APP_URL`: Public application URL.
- `ADMIN_PASSCODE`: Server-side passcode for unlocking the `/admin` Executive Control Plane. If unset, the server prompts the authenticated executive administrator to claim an initial passcode on first launch.
- `SESSION_SECRET`: Cryptographic HMAC signing secret for verified executive sessions.

---

## Local Development

```bash
npm install
npm run dev
```

The Express + Vite development server listens on `http://localhost:3000`.

---

## Seeding & Firebase Deployment

1. **Deploy Firestore Rules & Composite Indexes**:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```

2. **Build & Deploy Cloud Functions** (`functions/src/index.ts`):
   ```bash
   cd functions && npm install && npm run build && cd ..
   firebase deploy --only functions
   ```

3. **Seed Global USD Platform Settings & Admin Claim** (with `GOOGLE_APPLICATION_CREDENTIALS` set):
   ```bash
   export SEED_ADMIN_EMAIL="executive@yourdomain.com"
   export SEED_ADMIN_PASSWORD="use-a-strong-passphrase"
   npx tsx scripts/seed.ts
   ```

4. **Production Web Build**:
   ```bash
   npm run build
   npm run start
   ```
