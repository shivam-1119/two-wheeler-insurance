/* ============================================================================
   RideShield — Data Layer, Helpers & Premium Calculator Engine
   Matches exact ER structure: admin, customer, vehicle, policy, claim
   ============================================================================ */

(function (global) {
  'use strict';

  function isoOffset(daysOffset) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + daysOffset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function daysUntil(dateStr) {
    if (!dateStr) return 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateStr + 'T00:00:00');
    return Math.round((target - today) / 86400000);
  }

  function formatINR(num) {
    const n = Math.round(Number(num) || 0);
    return '₹' + n.toLocaleString('en-IN');
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function escapeHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Standard Two-Wheeler Premium Calculator (mirrors PHP backend/config.php)
   */
  function calculatePremium(input) {
    const type = input.policy_type === 'Third-Party' ? 'Third-Party' : 'Comprehensive';
    const rawIdv = Math.max(0, Number(input.idv) || 0);
    const idv = type === 'Third-Party' ? 0 : rawIdv;
    const ncb = type === 'Third-Party' ? 0 : Math.min(50, Math.max(0, Number(input.ncb_discount) || 0));
    const zeroDep = Boolean(input.zero_dep) && type === 'Comprehensive';
    const rsa = Boolean(input.rsa_addon);
    const engineCover = Boolean(input.engine_cover) && type === 'Comprehensive';
    const paCover = input.pa_cover === undefined ? true : Boolean(input.pa_cover);

    const baseTp = 1366;
    const ownDamage = type === 'Comprehensive' ? Math.round(idv * 0.0195 * 100) / 100 : 0;
    const ncbAmount = type === 'Comprehensive' ? Math.round(ownDamage * (ncb / 100) * 100) / 100 : 0;

    let addons = 0;
    if (zeroDep) addons += Math.round(idv * 0.0065 * 100) / 100;
    if (rsa) addons += 299;
    if (engineCover) addons += Math.round(idv * 0.0035 * 100) / 100;
    if (paCover) addons += 320;

    const subtotal = Math.round((baseTp + (ownDamage - ncbAmount) + addons) * 100) / 100;
    const gst = Math.round(subtotal * 0.18 * 100) / 100;
    const total = Math.round(subtotal + gst);

    return {
      policy_type: type,
      idv,
      base_tp: baseTp,
      own_damage: ownDamage,
      ncb_discount: ncb,
      ncb_amount: ncbAmount,
      addons,
      subtotal,
      gst,
      total,
    };
  }

  /**
   * Suggested IDV helper based on bike age (simple depreciation guide).
   */
  function suggestIdv(mfgYear) {
    const age = Math.max(0, new Date().getFullYear() - (Number(mfgYear) || new Date().getFullYear()));
    const baseExShowroom = 115000;
    const depRates = [0.05, 0.15, 0.25, 0.35, 0.45, 0.55];
    const dep = depRates[Math.min(age, depRates.length - 1)];
    return Math.round((baseExShowroom * (1 - dep)) / 1000) * 1000;
  }

  /**
   * Default realistic Indian two-wheeler seed data for instant demo mode.
   */
  function createSeedData() {
    const p1 = calculatePremium({ policy_type: 'Comprehensive', idv: 178000, ncb_discount: 20, zero_dep: true, rsa_addon: true, engine_cover: false, pa_cover: true });
    const p2 = calculatePremium({ policy_type: 'Comprehensive', idv: 64000, ncb_discount: 25, zero_dep: true, rsa_addon: false, engine_cover: false, pa_cover: true });
    const p3 = calculatePremium({ policy_type: 'Comprehensive', idv: 118000, ncb_discount: 0, zero_dep: true, rsa_addon: true, engine_cover: true, pa_cover: true });
    const p4 = calculatePremium({ policy_type: 'Comprehensive', idv: 152000, ncb_discount: 20, zero_dep: false, rsa_addon: true, engine_cover: false, pa_cover: true });
    const p5 = calculatePremium({ policy_type: 'Third-Party', idv: 0, ncb_discount: 0, zero_dep: false, rsa_addon: false, engine_cover: false, pa_cover: true });
    const p6 = calculatePremium({ policy_type: 'Comprehensive', idv: 68000, ncb_discount: 20, zero_dep: true, rsa_addon: false, engine_cover: false, pa_cover: true });
    const p7 = calculatePremium({ policy_type: 'Third-Party', idv: 0, ncb_discount: 0, zero_dep: false, rsa_addon: false, engine_cover: false, pa_cover: false });
    const p8 = calculatePremium({ policy_type: 'Comprehensive', idv: 142000, ncb_discount: 0, zero_dep: true, rsa_addon: true, engine_cover: true, pa_cover: true });
    const p9 = calculatePremium({ policy_type: 'Third-Party', idv: 0, ncb_discount: 0, zero_dep: false, rsa_addon: false, engine_cover: false, pa_cover: true });

    return {
      customers: [
        { customer_id: 1, name: 'Raviraj Gavade', phone: '9822011234', email: 'raviraj.gavade@email.com', address: '14 Shivaji Nagar, Kolhapur, MH', id_proof: '4812-9034-1122' },
        { customer_id: 2, name: 'Parth Patil', phone: '9850422345', email: 'parth.patil@email.com', address: '22 Rajarampuri 3rd Lane, Kolhapur, MH', id_proof: '5621-7789-3344' },
        { customer_id: 3, name: 'Gautam Redekar', phone: '9764133456', email: 'gautam.redekar@email.com', address: '8 Tarabai Park, Kolhapur, MH', id_proof: '6934-2145-5566' },
        { customer_id: 4, name: 'Snehal Deshmukh', phone: '9422544567', email: 'snehal.d@email.com', address: '105 Kothrud Depot Rd, Pune, MH', id_proof: '7345-6678-7788' },
        { customer_id: 5, name: 'Omkar Kulkarni', phone: '9890655678', email: 'omkar.kulkarni@email.com', address: '41 Shahupuri, Satara, MH', id_proof: '8456-1290-9900' },
        { customer_id: 6, name: 'Priya Joshi', phone: '9604766789', email: 'priya.joshi@email.com', address: '19 Vishrambag, Sangli, MH', id_proof: '9567-3412-2211' },
        { customer_id: 7, name: 'Siddharth Jadhav', phone: '9823877890', email: 'siddharth.j@email.com', address: '77 Gangapur Road, Nashik, MH', id_proof: '3124-8890-4433' },
        { customer_id: 8, name: 'Ananya Shinde', phone: '9158988901', email: 'ananya.shinde@email.com', address: '33 Baner Link Rd, Pune, MH', id_proof: '2789-5543-6655' },
      ],
      vehicles: [
        { vehicle_id: 1, customer_id: 1, reg_no: 'MH-09-EQ-4521', model_name: 'Royal Enfield Classic 350', engine_no: 'U3S5C1KL82341', chassis_no: 'ME3U3S5C1KL901234', mfg_year: 2024 },
        { vehicle_id: 2, customer_id: 2, reg_no: 'MH-09-FG-8812', model_name: 'Honda Activa 6G', engine_no: 'JF50ET7823412', chassis_no: 'ME4JF50ETN7823412', mfg_year: 2023 },
        { vehicle_id: 3, customer_id: 3, reg_no: 'MH-09-DP-3190', model_name: 'TVS Apache RTR 160 4V', engine_no: 'OE4F01928374', chassis_no: 'MD625BF19P1928374', mfg_year: 2025 },
        { vehicle_id: 4, customer_id: 4, reg_no: 'MH-12-TR-7745', model_name: 'Yamaha MT-15 V2', engine_no: 'G3M7E0091827', chassis_no: 'ME1RG52A1N0091827', mfg_year: 2024 },
        { vehicle_id: 5, customer_id: 5, reg_no: 'MH-11-CX-2044', model_name: 'Bajaj Pulsar NS200', engine_no: 'JLXCMB44821', chassis_no: 'MD2A36FZ1NCM44821', mfg_year: 2022 },
        { vehicle_id: 6, customer_id: 6, reg_no: 'MH-10-BK-6102', model_name: 'Suzuki Access 125', engine_no: 'AF219023451', chassis_no: 'MB8EA11ALN8023451', mfg_year: 2023 },
        { vehicle_id: 7, customer_id: 7, reg_no: 'MH-15-HZ-9931', model_name: 'Hero Splendor Plus', engine_no: 'HA10EYL99210', chassis_no: 'MBLHAW124LHL99210', mfg_year: 2021 },
        { vehicle_id: 8, customer_id: 8, reg_no: 'MH-14-KT-5518', model_name: 'Ather 450X Electric', engine_no: 'AT450M918273', chassis_no: 'MYH450X25A0918273', mfg_year: 2025 },
        { vehicle_id: 9, customer_id: 1, reg_no: 'MH-09-CD-1104', model_name: 'Honda Shine 125', engine_no: 'JC74EA551209', chassis_no: 'ME4JC74EAL5512091', mfg_year: 2020 },
      ],
      policies: [
        { policy_id: 1, policy_no: 'POL-2026-1001', vehicle_id: 1, policy_type: 'Comprehensive', idv: 178000, ncb_discount: 20, zero_dep: 1, rsa_addon: 1, engine_cover: 0, pa_cover: 1, premium: p1.total, start_date: isoOffset(-180), expiry_date: isoOffset(185), status: 'Active' },
        { policy_id: 2, policy_no: 'POL-2026-1002', vehicle_id: 2, policy_type: 'Comprehensive', idv: 64000, ncb_discount: 25, zero_dep: 1, rsa_addon: 0, engine_cover: 0, pa_cover: 1, premium: p2.total, start_date: isoOffset(-359), expiry_date: isoOffset(6), status: 'Active' },
        { policy_id: 3, policy_no: 'POL-2026-1003', vehicle_id: 3, policy_type: 'Comprehensive', idv: 118000, ncb_discount: 0, zero_dep: 1, rsa_addon: 1, engine_cover: 1, pa_cover: 1, premium: p3.total, start_date: isoOffset(-120), expiry_date: isoOffset(245), status: 'Active' },
        { policy_id: 4, policy_no: 'POL-2026-1004', vehicle_id: 4, policy_type: 'Comprehensive', idv: 152000, ncb_discount: 20, zero_dep: 0, rsa_addon: 1, engine_cover: 0, pa_cover: 1, premium: p4.total, start_date: isoOffset(-353), expiry_date: isoOffset(12), status: 'Active' },
        { policy_id: 5, policy_no: 'POL-2026-1005', vehicle_id: 5, policy_type: 'Third-Party', idv: 0, ncb_discount: 0, zero_dep: 0, rsa_addon: 0, engine_cover: 0, pa_cover: 1, premium: p5.total, start_date: isoOffset(-344), expiry_date: isoOffset(21), status: 'Active' },
        { policy_id: 6, policy_no: 'POL-2026-1006', vehicle_id: 6, policy_type: 'Comprehensive', idv: 68000, ncb_discount: 20, zero_dep: 1, rsa_addon: 0, engine_cover: 0, pa_cover: 1, premium: p6.total, start_date: isoOffset(-337), expiry_date: isoOffset(28), status: 'Active' },
        { policy_id: 7, policy_no: 'POL-2025-0987', vehicle_id: 7, policy_type: 'Third-Party', idv: 0, ncb_discount: 0, zero_dep: 0, rsa_addon: 0, engine_cover: 0, pa_cover: 0, premium: p7.total, start_date: isoOffset(-395), expiry_date: isoOffset(-30), status: 'Expired' },
        { policy_id: 8, policy_no: 'POL-2026-1008', vehicle_id: 8, policy_type: 'Comprehensive', idv: 142000, ncb_discount: 0, zero_dep: 1, rsa_addon: 1, engine_cover: 1, pa_cover: 1, premium: p8.total, start_date: isoOffset(-45), expiry_date: isoOffset(320), status: 'Active' },
        { policy_id: 9, policy_no: 'POL-2026-1009', vehicle_id: 9, policy_type: 'Third-Party', idv: 0, ncb_discount: 0, zero_dep: 0, rsa_addon: 0, engine_cover: 0, pa_cover: 1, premium: p9.total, start_date: isoOffset(-210), expiry_date: isoOffset(155), status: 'Active' },
      ],
      claims: [
        { claim_id: 1, policy_id: 1, incident_date: isoOffset(-52), reason: 'Front fender and indicator damage after minor slip near signal', claim_amount: 8400, status: 'Approved' },
        { claim_id: 2, policy_id: 2, incident_date: isoOffset(-18), reason: 'Left side panel scratch and mirror broken in parking', claim_amount: 3200, status: 'Under Review' },
        { claim_id: 3, policy_id: 4, incident_date: isoOffset(-6), reason: 'Rear brake lever and tail cowl cracked in low-speed collision', claim_amount: 11500, status: 'Pending' },
        { claim_id: 4, policy_id: 3, incident_date: isoOffset(-9), reason: 'Headlight assembly and visor replacement after pothole fall', claim_amount: 6800, status: 'Pending' },
        { claim_id: 5, policy_id: 8, incident_date: isoOffset(-34), reason: 'Charging flap hinge broken during heavy rain', claim_amount: 4100, status: 'Approved' },
        { claim_id: 6, policy_id: 5, incident_date: isoOffset(-40), reason: 'Own-damage request submitted on Third-Party policy', claim_amount: 5200, status: 'Rejected' },
      ],
    };
  }

  global.RSData = {
    isoOffset,
    daysUntil,
    formatINR,
    formatDate,
    escapeHtml,
    calculatePremium,
    suggestIdv,
    createSeedData,
  };
})(window);
