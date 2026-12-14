// Turbofan cycle model: two-spool, separate-exhaust turbofan.
// Design-point ("parametric") cycle analysis with real component losses,
// two-gas properties (cold air / hot combustion gas), chargeable turbine
// cooling air, and convergent nozzles that may choke.
// Works in the browser (window.TF) and in Node (module.exports).
(function (root) {
  const R = 287.05, g0 = 9.80665;

  // ISA standard atmosphere, 0 to 32 km. h in metres.
  function isa(h, dT = 0) {
    let T, p;
    if (h <= 11000) { T = 288.15 - 0.0065 * h; p = 101325 * (T / 288.15) ** 5.2559; }
    else if (h <= 20000) { T = 216.65; p = 22632.1 * Math.exp(-g0 * (h - 11000) / (R * 216.65)); }
    else { T = 216.65 + 0.001 * (h - 20000); p = 5474.89 * (T / 216.65) ** (-g0 / (0.001 * R)); }
    T += dT;
    return { T, p, rho: p / (R * T), a: Math.sqrt(1.4 * R * T) };
  }

  const DEFAULTS = {
    alt: 10668, mach: 0.80, dT: 0,           // flight condition (m, -, K)
    bpr: 10, fpr: 1.5, opr: 40, tit: 1600,   // cycle (-, -, -, K)
    fanD: 2.0, hub: 0.30, faceMach: 0.60,    // size: fan diameter (m), hub/tip, fan-face axial Mach
    eFan: 0.91, eComp: 0.91, eTurb: 0.90,    // polytropic efficiencies
    piInlet: 0.995, piBurner: 0.95, etaBurner: 0.995, etaMech: 0.99,
    piCoreNoz: 0.99, piFanNoz: 0.985, piBypassDuct: 0.99,
    cool: 0.15, ngvShare: 0.5,               // turbine cooling air (fraction of core flow), share cooling the NGVs
    cpc: 1004.5, gc: 1.40, cpt: 1155, gt: 1.33, LHV: 43.1e6,
  };

  // Mass flow parameter: m*sqrt(Tt)/(A*pt) at Mach M
  function mfp(M, g) { return Math.sqrt(g / R) * M * (1 + (g - 1) / 2 * M * M) ** (-(g + 1) / (2 * (g - 1))); }

  // Convergent nozzle: returns exit velocity, static T, static p and the
  // pressure-thrust term per unit mass flow (A(pe-p0)/m).
  function nozzle(Tt, pt, p0, cp, g) {
    const Rg = cp * (g - 1) / g;
    const crit = ((g + 1) / 2) ** (g / (g - 1));
    if (pt <= p0) return { ok: false, V: 0, T: Tt, p: p0, pth: 0, choked: false, npr: pt / p0 };
    if (pt / p0 >= crit) {
      const T = Tt * 2 / (g + 1), p = pt / crit, V = Math.sqrt(g * Rg * T);
      return { ok: true, V, T, p, pth: (p - p0) * Rg * T / (p * V), choked: true, npr: pt / p0 };
    }
    const T = Tt * (p0 / pt) ** ((g - 1) / g), V = Math.sqrt(2 * cp * (Tt - T));
    return { ok: true, V, T, p: p0, pth: 0, choked: false, npr: pt / p0 };
  }

  function run(input = {}) {
    const k = Object.assign({}, DEFAULTS, input);
    const { cpc, gc, cpt, gt, LHV } = k;
    const Rc = cpc * (gc - 1) / gc, Rt = cpt * (gt - 1) / gt;
    const amb = isa(k.alt, k.dT);
    const V0 = k.mach * amb.a;
    const warn = [];
    const S = {};          // stations: {Tt, pt}
    const st = (n, Tt, pt) => (S[n] = { Tt, pt });

    // 0 freestream, 2 fan face
    const Tt0 = amb.T * (1 + (gc - 1) / 2 * k.mach ** 2);
    const pt0 = amb.p * (Tt0 / amb.T) ** (gc / (gc - 1));
    st('0', Tt0, pt0);
    st('2', Tt0, pt0 * k.piInlet);

    // Fan (whole flow), bypass duct
    const tauF = k.fpr ** ((gc - 1) / (gc * k.eFan));
    st('13', S['2'].Tt * tauF, S['2'].pt * k.fpr);
    st('18', S['13'].Tt, S['13'].pt * k.piBypassDuct);
    const etaFan = (k.fpr ** ((gc - 1) / gc) - 1) / (tauF - 1);

    // Core compressor (booster + HPC) from fan exit to OPR
    const piCore = k.opr / k.fpr;
    if (piCore < 1) warn.push('OPR is below the fan pressure ratio.');
    const tauC = Math.max(piCore, 1) ** ((gc - 1) / (gc * k.eComp));
    st('3', S['13'].Tt * tauC, S['2'].pt * k.opr);
    const etaComp = piCore > 1 ? (piCore ** ((gc - 1) / gc) - 1) / (tauC - 1) : 1;

    // Combustor and HPT with turbine cooling air (fraction `cool` of core air, bled at
    // compressor exit). A share `ngvShare` cools the nozzle guide vanes and mixes in
    // before the HPT rotor, so it still does work; the rest re-enters after the HPT.
    const eps = k.cool, eps1 = eps * k.ngvShare, eps2 = eps - eps1;
    if (k.tit <= S['3'].Tt) warn.push('Turbine inlet temperature is below compressor exit temperature.');
    const fb = Math.max((cpt * k.tit - cpc * S['3'].Tt) / (k.etaBurner * LHV - cpt * k.tit), 0); // per burner air
    const f = (1 - eps) * fb;                                                                   // per core air
    st('4', k.tit, S['3'].pt * k.piBurner);
    const mix = (m1, T1, cp1, m2, T2, cp2) => (m1 * cp1 * T1 + m2 * cp2 * T2) / (m1 * cp1 + m2 * cp2);
    const m4 = (1 - eps) * (1 + fb);
    const Tt41 = mix(m4, k.tit, cpt, eps1, S['3'].Tt, cpc);       // rotor inlet temperature
    const m41 = m4 + eps1;

    // HPT drives core compressor
    const wComp = cpc * (S['3'].Tt - S['13'].Tt);             // per kg core air
    const Tt44 = Tt41 - wComp / (k.etaMech * m41 * cpt);
    const piHPT = (Tt44 / Tt41) ** (gt / ((gt - 1) * k.eTurb));
    const m45 = 1 + f;
    const Tt45 = mix(m41, Tt44, cpt, eps2, S['3'].Tt, cpc);
    st('45', Tt45, S['4'].pt * piHPT);

    // LPT drives the fan (whole flow, 1+BPR)
    const wFan = (1 + k.bpr) * cpc * (S['13'].Tt - S['2'].Tt);
    const Tt5 = Tt45 - wFan / (k.etaMech * m45 * cpt);
    if (Tt5 < 0.3 * Tt45) warn.push('The LPT cannot drive the fan: lower the BPR or fan pressure ratio, or raise TIT.');
    const piLPT = Math.max(Tt5 / Tt45, 1e-3) ** (gt / ((gt - 1) * k.eTurb));
    st('5', Tt5, S['45'].pt * piLPT);
    st('8', Tt5, S['5'].pt * k.piCoreNoz);

    // Nozzles
    const nc = nozzle(S['8'].Tt, S['8'].pt, amb.p, cpt, gt);
    const nf = nozzle(S['18'].Tt, S['18'].pt, amb.p, cpc, gc);
    if (!nc.ok) warn.push('Core nozzle pressure is below ambient: the core produces no jet. Lower BPR or FPR.');
    if (!nf.ok) warn.push('Fan nozzle pressure is below ambient.');

    // Thrust per unit core flow and per unit total flow
    const Fcore = (1 + f) * (nc.V + nc.pth) - V0;
    const Ffan = k.bpr * (nf.V + nf.pth - V0);
    const Fspec = (Fcore + Ffan) / (1 + k.bpr);          // N per kg/s total air
    const tsfc = (f / (1 + k.bpr)) / Fspec;             // kg/(N s)

    // Efficiencies (effective jet velocities include pressure thrust)
    const Vce = nc.V + nc.pth, Vfe = nf.V + nf.pth;
    const dKE = 0.5 * ((1 + f) * Vce ** 2 + k.bpr * Vfe ** 2 - (1 + k.bpr) * V0 ** 2);
    const etaTh = dKE / (f * LHV);
    const etaP = V0 > 0 ? (Fcore + Ffan) * V0 / dKE : 0;
    const etaO = V0 > 0 ? (Fcore + Ffan) * V0 / (f * LHV) : 0;

    // Size: airflow from fan area and fan-face Mach number
    const A = Math.PI / 4 * k.fanD ** 2 * (1 - k.hub ** 2);
    const m0 = A * S['2'].pt / Math.sqrt(S['2'].Tt) * mfp(k.faceMach, gc);
    const mCore = m0 / (1 + k.bpr);
    const F = Fspec * m0;
    const fuel = f * mCore;

    // Entropy relative to freestream (for the T-s diagram), J/(kg K)
    const sOf = (T, p, cp, Rg) => cp * Math.log(T / amb.T) - Rg * Math.log(p / amb.p);
    const ts = [
      ['0', amb.T, amb.p, 'c'], ['2', S['2'].Tt, S['2'].pt, 'c'], ['13', S['13'].Tt, S['13'].pt, 'c'],
      ['3', S['3'].Tt, S['3'].pt, 'c'], ['4', S['4'].Tt, S['4'].pt, 't'], ['45', Tt45, S['45'].pt, 't'],
      ['5', Tt5, S['5'].pt, 't'], ['9', nc.T, nc.p, 't'],
    ].map(([n, T, p, g]) => ({ n, T, p, s: g === 'c' ? sOf(T, p, cpc, Rc) : sOf(T, p, cpt, Rt) }));

    const ok = warn.length === 0 && nc.ok && nf.ok && Fspec > 0 && Tt5 > 0;
    return {
      ok, warn, input: k, amb, V0, S,
      f, fb, fuelAirRatio: f, Fspec, tsfc,
      tsfcImp: tsfc * 3600 / 0.45359237 * 4.4482216,   // lb/(lbf h)
      tsfcSI: tsfc * 1e6,                               // g/(kN s)
      etaTh, etaP, etaO, etaFan, etaComp,
      piHPT, piLPT, Tt44, Tt41,
      core: { V: nc.V, choked: nc.choked, npr: nc.npr, T: nc.T },
      fan: { V: nf.V, choked: nf.choked, npr: nf.npr, T: nf.T },
      m0, mCore, F, fuel, fuelHr: fuel * 3600,
      thrustSplitFan: Ffan / (Fcore + Ffan),
      wFan, wComp, ts,
    };
  }

  // Best fan pressure ratio for minimum TSFC at fixed BPR/OPR/TIT (golden section)
  function optimumFPR(input, lo = 1.15, hi = 3.5) {
    const J = x => { const r = run(Object.assign({}, input, { fpr: x })); return r.ok ? r.tsfc : 1e9; };
    // coarse scan (the feasible region ends abruptly where the core jet dies), then refine
    let best = lo, bj = J(lo);
    for (let x = lo; x <= hi; x += 0.02) { const j = J(x); if (j < bj) { bj = j; best = x; } }
    if (bj >= 1e9) return NaN;
    const gr = (Math.sqrt(5) - 1) / 2;
    let a = Math.max(lo, best - 0.02), b = Math.min(hi, best + 0.02), c = b - gr * (b - a), d = a + gr * (b - a);
    for (let i = 0; i < 40; i++) {
      if (J(c) < J(d)) b = d; else a = c;
      c = b - gr * (b - a); d = a + gr * (b - a);
    }
    return (a + b) / 2;
  }

  const api = { isa, run, optimumFPR, DEFAULTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TF = api;
})(typeof window !== 'undefined' ? window : globalThis);
