/**
 * Heritage Capital Trust — Administrative & Platform Configuration Seeder
 *
 * Usage:
 *   export SEED_ADMIN_EMAIL="your-admin@domain.com"
 *   export SEED_ADMIN_PASSWORD="your-strong-passphrase"
 *   npx tsx scripts/seed.ts
 */
import * as admin from 'firebase-admin';
import fs from 'node:fs';
import path from 'node:path';

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const appletConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
  projectId: string;
  firestoreDatabaseId?: string;
};

if (!admin.apps.length) {
  admin.initializeApp({
    projectId: appletConfig.projectId,
  });
}

const db = admin.firestore();
if (appletConfig.firestoreDatabaseId && appletConfig.firestoreDatabaseId !== '(default)') {
  db.settings({ databaseId: appletConfig.firestoreDatabaseId });
}

async function seedPlatform() {
  await db.collection('platform_settings').doc('global').set(
    {
      bankName: 'Heritage Capital Trust',
      supportEmail: 'concierge@heritagecapitaltrust.com',
      wireFeeUsd: 25,
      achFeeUsd: 0,
      dailyTransferLimitUsd: 50000,
      fraudAlertThresholdUsd: 10000,
      maintenanceMode: false,
      announcement: '',
      baseCurrency: 'USD',
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
  console.log('Seeded platform_settings/global with USD-only Heritage Capital Trust configuration.');

  const seedEmail = process.env.SEED_ADMIN_EMAIL;
  const seedPassword = process.env.SEED_ADMIN_PASSWORD;

  if (seedEmail && seedPassword) {
    let userRecord: admin.auth.UserRecord;
    try {
      userRecord = await admin.auth().getUserByEmail(seedEmail);
    } catch {
      userRecord = await admin.auth().createUser({
        email: seedEmail,
        password: seedPassword,
        displayName: 'Heritage Executive Administrator',
        emailVerified: true,
      });
    }

    await admin.auth().setCustomUserClaims(userRecord.uid, { role: 'admin' });
    await db.collection('admins').doc(userRecord.uid).set(
      {
        email: seedEmail.toLowerCase(),
        role: 'admin',
        seededAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    console.log(`Provisioned admin role and /admins/${userRecord.uid} for ${seedEmail}.`);
  } else {
    console.log('Skipped creating Firebase Auth admin user (set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to provision one).');
  }

  const clientEmail = process.env.SEED_CLIENT_EMAIL;
  const clientPassword = process.env.SEED_CLIENT_PASSWORD;
  const clientUsername = process.env.SEED_CLIENT_USERNAME || 'joanreeves';
  const clientName = process.env.SEED_CLIENT_NAME || 'Joan Luiser';

  if (clientEmail && clientPassword) {
    let clientRecord: admin.auth.UserRecord;
    try {
      clientRecord = await admin.auth().getUserByEmail(clientEmail);
    } catch {
      clientRecord = await admin.auth().createUser({
        email: clientEmail,
        password: clientPassword,
        displayName: clientName,
        emailVerified: true,
      });
    }

    const uid = clientRecord.uid;
    await db.collection('users').doc(uid).set(
      {
        uid,
        username: clientUsername,
        name: clientName,
        email: clientEmail,
        phone: '+1 (212) 555-0188',
        address: '740 Park Avenue, New York, NY 10021',
        employment: 'Private Principal',
        tier: 'Private',
        role: 'customer',
        kycStatus: 'approved',
        preferredLanguage: 'en',
        accounts: [
          {
            accountId: 'acct_chk_joan',
            type: 'Checking',
            number: '884019264102',
            routingNumber: '021000021',
            iban: 'US84HCTB021000021884019264102',
            balance: 250000000.0,
            apy: 0.45,
          },
          {
            accountId: 'acct_sav_joan',
            type: 'Savings',
            number: '884019264209',
            routingNumber: '021000021',
            iban: 'US84HCTB021000021884019264209',
            balance: 550050.0,
            apy: 4.65,
          },
        ],
        preferences: {
          language: 'en',
          balanceMasked: false,
          voiceEnabled: true,
          emailAlerts: true,
          pushAlerts: true,
        },
        totpEnabled: false,
        status: 'active',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    await db.collection('cards').doc(`card_cc_${uid.slice(0, 8)}`).set({
      userId: uid,
      accountId: 'acct_chk_joan',
      cardType: 'credit',
      cardholderName: clientName.toUpperCase(),
      last4: '8841',
      maskedPan: '4532 •••• •••• 8841',
      expiry: '07/30',
      tier: 'Private',
      status: 'active',
      dailyLimit: 50000,
      monthlyLimit: 200000,
      spentMonth: 0,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const txs = [
      {
        id: `tx_open_${uid.slice(0, 6)}`,
        recipientName: 'Heritage Capital Trust — Account Opening',
        recipientAccount: 'HCT-OPEN-2026',
        amount: 50.0,
        fee: 0,
        type: 'credit',
        status: 'completed',
        note: 'Initial checking account opening deposit (July 3, 2026)',
        category: 'Account Opening',
        date: new Date('2026-07-03T10:15:00Z'),
      },
      {
        id: `tx_retire_${uid.slice(0, 6)}`,
        recipientName: 'Institutional Retirement Buyout Settlement',
        recipientAccount: 'FEDWIRE-9940128',
        amount: 250000000.0,
        fee: 0,
        type: 'credit',
        status: 'completed',
        note: 'Retirement buyout payment settlement (July 4, 2026)',
        category: 'Retirement Buyout',
        date: new Date('2026-07-04T14:30:00Z'),
      },
      {
        id: `tx_wf_${uid.slice(0, 6)}`,
        recipientName: 'Wells Fargo Bank, N.A.',
        recipientAccount: 'WF-WIRE-882410',
        amount: 40000.0,
        fee: 15,
        type: 'transfer',
        status: 'failed',
        note: 'Wire transfer to Wells Fargo — failed settlement (July 5, 2026)',
        category: 'External Wire',
        date: new Date('2026-07-05T11:20:00Z'),
      },
      {
        id: `tx_enable_${uid.slice(0, 6)}`,
        recipientName: 'Heritage Clearing — Transfer Enablement',
        recipientAccount: 'HCT-ENABLE-803',
        amount: 1100.0,
        fee: 0,
        type: 'debit',
        status: 'failed',
        note: 'Transfer enablement payment — failed (August 3, 2026)',
        category: 'Compliance & Clearing',
        date: new Date('2026-08-03T09:45:00Z'),
      },
    ];

    for (const item of txs) {
      await db.collection('transactions').doc(item.id).set({
        userId: uid,
        userName: clientName,
        fromAccountId: 'acct_chk_joan',
        recipientName: item.recipientName,
        recipientAccount: item.recipientAccount,
        amount: item.amount,
        fee: item.fee,
        note: item.note,
        category: item.category,
        type: item.type,
        status: item.status,
        receiptNumber: `HCT-${item.id.slice(-6).toUpperCase()}`,
        createdAt: admin.firestore.Timestamp.fromDate(item.date),
      });
    }

    console.log(`Provisioned client Auth & Firestore portfolio for ${clientEmail} (${clientUsername}).`);
  }
}

seedPlatform()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
