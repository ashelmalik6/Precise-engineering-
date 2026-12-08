import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SECURITY_SETTINGS,
  DEFAULT_USERS,
  DEFAULT_WOOD_AGENTS,
  DEFAULT_WOOD_TIMBER_ITEMS,
  createInitialSecurityState,
  createInitialState,
} from '../data/defaults';
import {
  encryptStateToVault,
  isEncryptedVaultEnvelope,
  reencryptStateWithDek,
  unlockVaultWithSecret,
} from './storageCrypto';
import { buildAccountGreeting, extractUserFirstName } from './userGreeting';

test('createInitialSecurityState initializes admin user, master pin and audit log', () => {
  const sec = createInitialSecurityState();
  assert.equal(sec.activeUserId, 'usr_admin');
  assert.equal(sec.users.length, 3);
  assert.equal(sec.securitySettings.masterPin, '2026');
  assert.equal(sec.securitySettings.autoLockMinutes, 15);
  assert.equal(sec.securitySettings.encryptLocalStorage, false);
  assert.ok(sec.auditLogs.length >= 1);
});

test('admin user has full management permissions', () => {
  const admin = DEFAULT_USERS.find((u) => u.role === 'admin');
  assert.ok(admin);
  assert.equal(admin.pinCode, '2026');
  assert.equal(admin.permissions.canManageSecurity, true);
  assert.equal(admin.permissions.canManageFinances, true);
  assert.equal(admin.permissions.canDeleteRecords, true);
});

test('site engineer and accountant have restricted security permissions', () => {
  const siteEng = DEFAULT_USERS.find((u) => u.role === 'site_engineer');
  const acc = DEFAULT_USERS.find((u) => u.role === 'accountant');
  assert.ok(siteEng);
  assert.ok(acc);
  assert.equal(siteEng.permissions.canManageSecurity, false);
  assert.equal(acc.permissions.canManageSecurity, false);
  assert.equal(acc.permissions.canManageFinances, true);
});

test('AES-256-GCM vault encryption hides sensitive state and unlocks with password or quick PIN', async () => {
  const state = createInitialState();
  state.projects = [
    {
      id: 'proj_secret_1',
      name: 'Confidential Tower Alpha',
      client: 'VIP Client Holdings',
      location: 'New Cairo',
      budget: 9500000,
      startDate: '2026-01-15',
      startTimestamp: Date.now(),
      status: 'active',
      progress: 35,
      createdAt: Date.now(),
    },
  ];

  const { envelope, dek } = await encryptStateToVault(state, 'StrongPass#2026', '4829');
  assert.equal(isEncryptedVaultEnvelope(envelope), true);
  assert.equal(envelope.algorithm, 'AES-256-GCM');
  assert.equal(envelope.kdf, 'PBKDF2-SHA256');
  assert.ok(envelope.wrappedKeyByPassword.wrappedKey.length > 10);
  assert.ok(envelope.wrappedKeyByPin?.wrappedKey);

  // Sensitive project details and plaintext PINs must not appear in serialized vault envelope
  const { encryptedAt: _ignoredTimestamp, ...envelopeWithoutTimestamp } = envelope;
  const serialized = JSON.stringify(envelopeWithoutTimestamp);
  assert.equal(serialized.includes('Confidential Tower Alpha'), false);
  assert.equal(serialized.includes('VIP Client Holdings'), false);
  assert.equal(serialized.includes('StrongPass#2026'), false);
  assert.equal(JSON.stringify(envelope.publicMeta).includes('4829'), false);
  assert.equal(JSON.stringify(envelope.wrappedKeyByPin).includes('4829'), false);

  // Unlock with master password
  const unlockedByPassword = await unlockVaultWithSecret(envelope, 'StrongPass#2026');
  assert.equal(unlockedByPassword.state.projects[0]?.name, 'Confidential Tower Alpha');
  assert.equal(unlockedByPassword.state.projects[0]?.budget, 9500000);

  // Unlock with quick PIN
  const unlockedByPin = await unlockVaultWithSecret(envelope, '4829');
  assert.equal(unlockedByPin.state.projects[0]?.client, 'VIP Client Holdings');

  // Re-encrypt updated state with same DEK
  const updatedState = {
    ...state,
    projects: [
      ...state.projects,
      {
        id: 'proj_secret_2',
        name: 'Updated Annex Beta',
        client: 'Partner Co',
        location: '6th of October',
        budget: 1200000,
        startDate: '2026-02-01',
        startTimestamp: Date.now(),
        status: 'active' as const,
        progress: 10,
        createdAt: Date.now(),
      },
    ],
  };
  const nextEnvelope = await reencryptStateWithDek(updatedState, dek, envelope);
  const reUnlocked = await unlockVaultWithSecret(nextEnvelope, 'StrongPass#2026');
  assert.equal(reUnlocked.state.projects.length, 2);
  assert.equal(reUnlocked.state.projects[1]?.name, 'Updated Annex Beta');

  // Reject invalid secret
  await assert.rejects(() => unlockVaultWithSecret(nextEnvelope, 'WrongSecret999'), /INVALID_VAULT_SECRET/);
  assert.equal(DEFAULT_SECURITY_SETTINGS.encryptionAlgorithm, 'AES-256-GCM');
});

test('extractUserFirstName & buildAccountGreeting personalize welcome message per account', () => {
  const settings = { greetingAr: 'مرحباً لؤي', greetingEn: 'Welcome Loai' };

  assert.equal(
    extractUserFirstName({ displayName: 'ماك', username: 'mak' }),
    'ماك'
  );
  assert.equal(
    buildAccountGreeting({ id: 'usr_mak', displayName: 'ماك', username: 'mak' }, settings, 'ar'),
    'مرحباً ماك'
  );

  assert.equal(
    extractUserFirstName({ displayName: 'Mak service', username: 'mak.service' }),
    'Mak'
  );
  assert.equal(
    buildAccountGreeting({ id: 'usr_mak2', displayName: 'Mak service', username: 'mak.service' }, settings, 'ar'),
    'مرحباً Mak'
  );

  assert.equal(
    buildAccountGreeting({ id: 'usr_ali', displayName: 'علي حسن', username: 'ali' }, settings, 'ar'),
    'مرحباً علي'
  );
  assert.equal(
    buildAccountGreeting({ id: 'usr_ali_en', displayName: 'م. علي', username: 'ali' }, settings, 'en'),
    'Welcome علي'
  );

  assert.equal(
    buildAccountGreeting(
      { id: 'usr_admin', displayName: 'م. لؤي حسين درار (المدير العام)', username: 'admin' },
      settings,
      'ar'
    ),
    'مرحباً لؤي'
  );
  assert.equal(
    buildAccountGreeting(
      { id: 'usr_admin', displayName: 'م. لؤي حسين درار (المدير العام)', username: 'admin' },
      settings,
      'en'
    ),
    'Welcome Loai'
  );

  // Compound Arabic name preserved cleanly
  assert.equal(
    extractUserFirstName({ displayName: 'م. عبد الرحمن خالد', username: 'abdo' }),
    'عبد الرحمن'
  );
});

test('woodwork catalog includes verified Egyptian agents, codes, pricing & startup lock is enabled', () => {
  assert.equal(DEFAULT_SECURITY_SETTINGS.isLockEnabled, true);
  assert.ok(DEFAULT_WOOD_AGENTS.length >= 8);
  assert.ok(DEFAULT_WOOD_TIMBER_ITEMS.length >= 16);
  const hasTopQuality = DEFAULT_WOOD_TIMBER_ITEMS.some((w) => w.qualityTier === 'premium');
  const hasBestPrice = DEFAULT_WOOD_TIMBER_ITEMS.some((w) => w.priceTier === 'best_value');
  assert.equal(hasTopQuality, true);
  assert.equal(hasBestPrice, true);
  assert.equal(
    DEFAULT_WOOD_TIMBER_ITEMS.every((w) => w.code.length > 0 && w.agentNameAr.length > 0 && w.priceMaxEgp >= w.priceMinEgp),
    true
  );
});


