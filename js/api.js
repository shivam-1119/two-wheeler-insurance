/* ============================================================================
   RideShield — Dual-Mode API Layer
   1. Automatically detects PHP + MySQL backend when hosted on XAMPP/Apache
   2. Seamlessly falls back to localStorage persistence when opened directly
      in browser (file:// or static server) — zero setup required!
   ============================================================================ */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'rideshield_twowheeler_db_v1';
  const SESSION_KEY = 'rideshield_session_v1';
  const API_URL = 'backend/api.php';

  let mode = 'local'; // 'mysql' | 'local'

  function readLocalDb() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.customers) && Array.isArray(parsed.policies)) {
          return parsed;
        }
      }
    } catch (_) {
      // Fallback to fresh seed data
    }
    const seed = global.RSData.createSeedData();
    writeLocalDb(seed);
    return seed;
  }

  function writeLocalDb(db) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  function nextId(list, key) {
    return list.reduce((max, item) => Math.max(max, Number(item[key]) || 0), 0) + 1;
  }

  async function requestPhp(action, body = null) {
    const opts = {
      method: body ? 'POST' : 'GET',
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    };
    const res = await fetch(`${API_URL}?action=${encodeURIComponent(action)}`, opts);
    const data = await res.json();
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || 'Request failed');
    }
    return data;
  }

  async function detectMode() {
    if (window.location.protocol === 'file:') {
      mode = 'local';
      return mode;
    }
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 1400);
      const res = await fetch(`${API_URL}?action=ping`, { signal: ctrl.signal, credentials: 'same-origin' });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok && data.mode === 'mysql') {
          mode = 'mysql';
          return mode;
        }
      }
    } catch (_) {
      // Fall back to local demo storage cleanly
    }
    mode = 'local';
    return mode;
  }

  const RSApi = {
    getMode: () => mode,
    detectMode,

    async getSession() {
      if (mode === 'mysql') {
        return requestPhp('session');
      }
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (raw) return { ok: true, authenticated: true, user: JSON.parse(raw) };
      } catch (_) {}
      return { ok: true, authenticated: false };
    },

    async login(username, password) {
      if (mode === 'mysql') {
        return requestPhp('login', { username, password });
      }
      if (username.trim().toLowerCase() === 'admin' && password === 'admin123') {
        const user = { admin_id: 1, username: 'admin', full_name: 'Agency Admin' };
        localStorage.setItem(SESSION_KEY, JSON.stringify(user));
        return { ok: true, user };
      }
      throw new Error('Invalid credentials. Use admin / admin123 for demo mode.');
    },

    async logout() {
      if (mode === 'mysql') {
        return requestPhp('logout', {});
      }
      localStorage.removeItem(SESSION_KEY);
      return { ok: true };
    },

    async bootstrap() {
      if (mode === 'mysql') {
        return requestPhp('bootstrap');
      }
      const db = readLocalDb();
      let changed = false;
      const today = global.RSData.isoOffset(0);
      db.policies.forEach((p) => {
        if (p.status === 'Active' && p.expiry_date < today) {
          p.status = 'Expired';
          changed = true;
        }
      });
      if (changed) writeLocalDb(db);
      return { ok: true, ...db };
    },

    async saveCustomer(payload) {
      if (mode === 'mysql') return requestPhp('save_customer', payload);
      const db = readLocalDb();
      const id = Number(payload.customer_id) || 0;
      if (id > 0) {
        const idx = db.customers.findIndex((c) => Number(c.customer_id) === id);
        if (idx >= 0) db.customers[idx] = { ...db.customers[idx], ...payload, customer_id: id };
      } else {
        const newId = nextId(db.customers, 'customer_id');
        db.customers.unshift({ ...payload, customer_id: newId });
      }
      writeLocalDb(db);
      return { ok: true };
    },

    async deleteCustomer(customer_id) {
      if (mode === 'mysql') return requestPhp('delete_customer', { customer_id });
      const db = readLocalDb();
      const id = Number(customer_id);
      const vehicleIds = db.vehicles.filter((v) => Number(v.customer_id) === id).map((v) => Number(v.vehicle_id));
      const policyIds = db.policies.filter((p) => vehicleIds.includes(Number(p.vehicle_id))).map((p) => Number(p.policy_id));
      db.customers = db.customers.filter((c) => Number(c.customer_id) !== id);
      db.vehicles = db.vehicles.filter((v) => Number(v.customer_id) !== id);
      db.policies = db.policies.filter((p) => !vehicleIds.includes(Number(p.vehicle_id)));
      db.claims = db.claims.filter((cl) => !policyIds.includes(Number(cl.policy_id)));
      writeLocalDb(db);
      return { ok: true };
    },

    async saveVehicle(payload) {
      if (mode === 'mysql') return requestPhp('save_vehicle', payload);
      const db = readLocalDb();
      const id = Number(payload.vehicle_id) || 0;
      const clean = {
        ...payload,
        customer_id: Number(payload.customer_id),
        reg_no: String(payload.reg_no || '').trim().toUpperCase(),
        engine_no: String(payload.engine_no || '').trim().toUpperCase(),
        chassis_no: String(payload.chassis_no || '').trim().toUpperCase(),
        mfg_year: Number(payload.mfg_year),
      };
      const dup = db.vehicles.find((v) => v.reg_no.toUpperCase() === clean.reg_no && Number(v.vehicle_id) !== id);
      if (dup) throw new Error('Registration number already exists.');
      if (id > 0) {
        const idx = db.vehicles.findIndex((v) => Number(v.vehicle_id) === id);
        if (idx >= 0) db.vehicles[idx] = { ...db.vehicles[idx], ...clean, vehicle_id: id };
      } else {
        clean.vehicle_id = nextId(db.vehicles, 'vehicle_id');
        db.vehicles.unshift(clean);
      }
      writeLocalDb(db);
      return { ok: true };
    },

    async deleteVehicle(vehicle_id) {
      if (mode === 'mysql') return requestPhp('delete_vehicle', { vehicle_id });
      const db = readLocalDb();
      const id = Number(vehicle_id);
      const policyIds = db.policies.filter((p) => Number(p.vehicle_id) === id).map((p) => Number(p.policy_id));
      db.vehicles = db.vehicles.filter((v) => Number(v.vehicle_id) !== id);
      db.policies = db.policies.filter((p) => Number(p.vehicle_id) !== id);
      db.claims = db.claims.filter((cl) => !policyIds.includes(Number(cl.policy_id)));
      writeLocalDb(db);
      return { ok: true };
    },

    async savePolicy(payload) {
      if (mode === 'mysql') return requestPhp('save_policy', payload);
      const db = readLocalDb();
      const id = Number(payload.policy_id) || 0;
      const renewFromId = Number(payload.renew_from_policy_id) || 0;
      const calc = global.RSData.calculatePremium(payload);
      const today = global.RSData.isoOffset(0);
      const status = payload.expiry_date < today ? 'Expired' : (payload.status || 'Active');

      const record = {
        vehicle_id: Number(payload.vehicle_id),
        policy_type: calc.policy_type,
        idv: calc.idv,
        ncb_discount: calc.ncb_discount,
        zero_dep: payload.zero_dep && calc.policy_type === 'Comprehensive' ? 1 : 0,
        rsa_addon: payload.rsa_addon ? 1 : 0,
        engine_cover: payload.engine_cover && calc.policy_type === 'Comprehensive' ? 1 : 0,
        pa_cover: payload.pa_cover === false ? 0 : 1,
        premium: calc.total,
        start_date: payload.start_date,
        expiry_date: payload.expiry_date,
        status,
      };

      if (id > 0) {
        const idx = db.policies.findIndex((p) => Number(p.policy_id) === id);
        if (idx >= 0) db.policies[idx] = { ...db.policies[idx], ...record, policy_id: id };
      } else {
        if (renewFromId > 0) {
          const old = db.policies.find((p) => Number(p.policy_id) === renewFromId);
          if (old) old.status = 'Renewed';
        }
        const newId = nextId(db.policies, 'policy_id');
        const year = new Date().getFullYear();
        const policyNo = payload.policy_no || `POL-${year}-${1000 + newId}`;
        db.policies.unshift({ policy_id: newId, policy_no: policyNo, ...record });
      }
      writeLocalDb(db);
      return { ok: true, premium: calc.total };
    },

    async deletePolicy(policy_id) {
      if (mode === 'mysql') return requestPhp('delete_policy', { policy_id });
      const db = readLocalDb();
      const id = Number(policy_id);
      db.policies = db.policies.filter((p) => Number(p.policy_id) !== id);
      db.claims = db.claims.filter((cl) => Number(cl.policy_id) !== id);
      writeLocalDb(db);
      return { ok: true };
    },

    async saveClaim(payload) {
      if (mode === 'mysql') return requestPhp('save_claim', payload);
      const db = readLocalDb();
      const id = Number(payload.claim_id) || 0;
      const record = {
        policy_id: Number(payload.policy_id),
        incident_date: payload.incident_date,
        reason: String(payload.reason || '').trim(),
        claim_amount: Number(payload.claim_amount) || 0,
        status: payload.status || 'Pending',
      };
      if (id > 0) {
        const idx = db.claims.findIndex((c) => Number(c.claim_id) === id);
        if (idx >= 0) db.claims[idx] = { ...db.claims[idx], ...record, claim_id: id };
      } else {
        record.claim_id = nextId(db.claims, 'claim_id');
        db.claims.unshift(record);
      }
      writeLocalDb(db);
      return { ok: true };
    },

    async updateClaimStatus(claim_id, status) {
      if (mode === 'mysql') return requestPhp('update_claim_status', { claim_id, status });
      const db = readLocalDb();
      const claim = db.claims.find((c) => Number(c.claim_id) === Number(claim_id));
      if (claim) claim.status = status;
      writeLocalDb(db);
      return { ok: true };
    },

    async deleteClaim(claim_id) {
      if (mode === 'mysql') return requestPhp('delete_claim', { claim_id });
      const db = readLocalDb();
      db.claims = db.claims.filter((c) => Number(c.claim_id) !== Number(claim_id));
      writeLocalDb(db);
      return { ok: true };
    },

    resetDemoData() {
      const seed = global.RSData.createSeedData();
      writeLocalDb(seed);
      return seed;
    },
  };

  global.RSApi = RSApi;
})(window);
