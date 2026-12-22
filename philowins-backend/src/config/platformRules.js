const fs = require('node:fs');
const path = require('node:path');
const env = require('./env');

const DEFAULT_RULES_FILE = path.resolve(__dirname, '../../data/platform-rules.json');

function buildDefaults(baseEnv = env) {
  return {
    storeName: 'Philowins Marketplace',
    supportEmail: baseEnv.admin.email || 'support@philowins.com',
    supportPhone: '',
    currency: 'INR',
    deliveryFeeFlat: Number(baseEnv.payment.deliveryFeeFlat || 0),
    freeDeliveryThreshold: Number(baseEnv.payment.freeDeliveryThreshold || 499),
    commissionPercent: 0,
    minPayoutThreshold: 500,
    settlementCycleDays: 7,
    returnWindowDays: 7,
    sellerOnboardingMode: 'otp_auto_activate',
    productPublishingMode: 'auto_publish',
    maintenanceNotice: '',
    adminProfile: {
      displayName: 'Philowins Admin',
      title: 'Marketplace Super Admin',
      department: 'Marketplace Operations',
      phone: '',
      updatedAt: null,
    },
    recentChanges: [],
  };
}

function createPlatformRulesStore({ filePath = DEFAULT_RULES_FILE, persist = true, syncEnv = true } = {}) {
  let state = buildDefaults(env);

  if (persist) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        state = {
          ...state,
          ...raw,
          adminProfile: {
            ...state.adminProfile,
            ...(raw.adminProfile || {}),
          },
          recentChanges: Array.isArray(raw.recentChanges) ? raw.recentChanges.slice(0, 30) : [],
        };
      }
    } catch {
      // Keep safe defaults if config file is missing or malformed
    }
  }

  if (syncEnv) {
    env.payment.deliveryFeeFlat = Number(state.deliveryFeeFlat || 0);
    env.payment.freeDeliveryThreshold = Number(state.freeDeliveryThreshold || 499);
  }

  function saveToDisk() {
    if (!persist) return;
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(state, null, 2), 'utf8');
    } catch {
      // Ignore write failures cleanly
    }
  }

  return {
    getRules() {
      return {
        ...state,
        adminProfile: { ...state.adminProfile },
        recentChanges: [...state.recentChanges],
      };
    },

    updateRules(patch, actorEmail = 'admin') {
      const changedKeys = [];
      const scalarKeys = [
        'storeName',
        'supportEmail',
        'supportPhone',
        'deliveryFeeFlat',
        'freeDeliveryThreshold',
        'commissionPercent',
        'minPayoutThreshold',
        'settlementCycleDays',
        'returnWindowDays',
        'sellerOnboardingMode',
        'productPublishingMode',
        'maintenanceNotice',
      ];

      for (const k of scalarKeys) {
        if (patch[k] !== undefined && patch[k] !== state[k]) {
          state[k] = patch[k];
          changedKeys.push(k);
        }
      }

      if (syncEnv) {
        env.payment.deliveryFeeFlat = Number(state.deliveryFeeFlat || 0);
        env.payment.freeDeliveryThreshold = Number(state.freeDeliveryThreshold || 499);
      }

      if (changedKeys.length > 0) {
        state.recentChanges = [
          {
            id: `policy-${Date.now()}`,
            type: 'POLICY',
            actor: actorEmail,
            action: `Updated marketplace settings (${changedKeys.join(', ')})`,
            timestamp: new Date().toISOString(),
          },
          ...state.recentChanges,
        ].slice(0, 30);
      }

      saveToDisk();
      return this.getRules();
    },

    updateAdminProfile(patch, actorEmail = 'admin') {
      state.adminProfile = {
        ...state.adminProfile,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      state.recentChanges = [
        {
          id: `profile-${Date.now()}`,
          type: 'PROFILE',
          actor: actorEmail,
          action: 'Updated Admin Profile details',
          timestamp: new Date().toISOString(),
        },
        ...state.recentChanges,
      ].slice(0, 30);
      saveToDisk();
      return this.getRules().adminProfile;
    },
  };
}

module.exports = {
  createPlatformRulesStore,
  platformRulesStore: createPlatformRulesStore(),
};
