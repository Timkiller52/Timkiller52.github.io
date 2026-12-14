// Public reference data for civil turbofans (approximate; see sources in README).
// cruise: altitude m, Mach, TSFC lb/(lbf h). takeoff: static sea-level thrust kN, TSFC if published.
(function (root) {
  const TECH = {
    '1980s': { label: '1980s technology', eFan: 0.89, eComp: 0.90, eTurb: 0.89, cool: 0.18, piBurner: 0.95, titCruise: 1400, titTO: 1550 },
    '1990s': { label: '1990s technology', eFan: 0.91, eComp: 0.91, eTurb: 0.90, cool: 0.16, piBurner: 0.95, titCruise: 1450, titTO: 1650 },
    '2010s': { label: '2010s technology', eFan: 0.93, eComp: 0.92, eTurb: 0.92, cool: 0.12, piBurner: 0.96, titCruise: 1550, titTO: 1800 },
  };
  const ENGINES = [
    { id: 'cf6', name: 'CF6-80C2B2', app: 'Boeing 767', tech: '1980s', bpr: 5.31, opr: 27.4, fanD: 2.36, toKN: 233, cruise: { alt: 10668, mach: 0.80, tsfc: 0.576 }, src: 'aed' },
    { id: 'v25', name: 'V2528-D5', app: 'MD-90', tech: '1980s', bpr: 4.7, opr: 30.5, fanD: 1.61, toKN: 125, cruise: { alt: 10668, mach: 0.80, tsfc: 0.574 }, src: 'aed' },
    { id: 'cfm5c', name: 'CFM56-5C', app: 'Airbus A340', tech: '1990s', bpr: 6.6, opr: 31.5, fanD: 1.84, toKN: 139, cruise: { alt: 10668, mach: 0.80, tsfc: 0.545 }, src: 'aed' },
    { id: 'cfm7b', name: 'CFM56-7B24', app: 'Boeing 737 NG', tech: '1990s', bpr: 5.3, opr: 32.7, fanD: 1.55, toKN: 107, cruise: { alt: 10668, mach: 0.78, tsfc: 0.627 }, src: 'wiki' },
    { id: 'ge90', name: 'GE90-85B', app: 'Boeing 777', tech: '1990s', bpr: 8.4, opr: 39.3, fanD: 3.12, toKN: 376, toTsfc: 0.298, cruise: { alt: 10668, mach: 0.83, tsfc: 0.52 }, src: 'wiki' },
    { id: 'genx', name: 'GEnx-1B76', app: 'Boeing 787-10', tech: '2010s', bpr: 9.0, opr: 43, fanD: 2.82, toKN: 340, toTsfc: 0.2845, cruise: { alt: 10668, mach: 0.85, tsfc: 0.512 }, src: 'wiki' },
    { id: 'xwb', name: 'Trent XWB-97', app: 'Airbus A350-1000', tech: '2010s', bpr: 9.3, opr: 50, fanD: 3.00, toKN: 431, cruise: { alt: 10668, mach: 0.85, tsfc: 0.478 }, src: 'wiki' },
    { id: 'leap', name: 'LEAP-1A', app: 'Airbus A320neo', tech: '2010s', bpr: 11, opr: 40, fanD: 1.98, toKN: 143, cruise: { alt: 10668, mach: 0.78, tsfc: 0.51 }, src: 'wiki' },
    { id: 'gtf', name: 'PW1127G', app: 'Airbus A320neo', tech: '2010s', bpr: 12.5, opr: 50, fanD: 2.06, toKN: 120, cruise: { alt: 10668, mach: 0.78, tsfc: 0.463 }, src: 'wiki' },
  ];

  // Head-to-head groups: engines offered on the same airframe.
  // Stage lists run front to back; spool: L low, I intermediate, H high pressure.
  const COMPARE = [
    { id: 'b777', title: 'Boeing 777-200ER: GE vs Pratt & Whitney vs Rolls-Royce', cruise: { alt: 10668, mach: 0.84 }, tech: '1990s', engines: [
      { id: 'ge90', maker: 'General Electric', name: 'GE90-94B', spools: 2, fanD: 3.12, blades: '22 carbon-fibre composite', bpr: 8.4, opr: 40, toKN: 417, weightKg: 7893, eis: 1995, tsfcPub: 0.52, tsfcNote: 'GE90-85B, cruise',
        stages: [['Fan', 1, 'L'], ['Booster', 3, 'L'], ['HPC', 10, 'H'], ['HPT', 2, 'H'], ['LPT', 6, 'L']],
        notes: ['Biggest fan of the three by far (3.12 m) and the highest bypass ratio: the clean-sheet bet on propulsive efficiency.', 'First composite fan blades in airline service, needed to keep a fan that size light.', 'Heaviest engine, and its 10-stage, 23:1 HP compressor was new technology that cost early reliability.', 'Grew into the GE90-115B, the only engine for the 777-300ER and 777-200LR, so it won the type in the end.'] },
      { id: 'pw4090', maker: 'Pratt & Whitney', name: 'PW4090', spools: 2, fanD: 2.84, blades: '22 hollow titanium', bpr: 6.0, opr: 39, fpr: 1.75, toKN: 400, weightKg: 7140, eis: 1997, tsfcPub: 0.581, tsfcNote: 'PW4098, cruise',
        stages: [['Fan', 1, 'L'], ['LPC', 6, 'L'], ['HPC', 11, 'H'], ['HPT', 2, 'H'], ['LPT', 7, 'L']],
        notes: ['A scaled-up derivative of the PW4000-94 already flying on the 747, 767 and MD-11: lowest development risk.', 'Smallest bypass ratio and the highest fan pressure ratio (about 1.7 to 1.8), so a faster, less efficient jet.', 'Most stages (27): the twin-spool layout needs a long LP compressor to supercharge the core.', 'The hollow titanium fan blades later suffered fatigue failures (United 328, 2021) that grounded PW-powered 777s.'] },
      { id: 'trent895', maker: 'Rolls-Royce', name: 'Trent 895', spools: 3, fanD: 2.80, blades: '26 wide-chord hollow titanium', bpr: 6.4, opr: 40, toKN: 413, weightKg: 6078, eis: 1996, tsfcPub: 0.575, tsfcNote: 'Trent 800, condition not stated',
        stages: [['Fan', 1, 'L'], ['IPC', 8, 'I'], ['HPC', 6, 'H'], ['HPT', 1, 'H'], ['IPT', 1, 'I'], ['LPT', 5, 'L']],
        notes: ['Three spools: each compressor turns at its own best speed, so it needs fewer stages and is the shortest and stiffest.', 'Lightest of the three by about 1 to 1.8 tonnes per engine, which a twin carries on every flight.', 'Bypass ratio and fan size close to the Pratt; its edge is weight and stiffness, not cycle.', 'Took the largest share of 777-200/200ER/300 engine orders (about 40 %).'] },
    ] },
    { id: 'a320neo', title: 'Airbus A320neo: CFM (GE and Safran) vs Pratt & Whitney', cruise: { alt: 10668, mach: 0.78 }, tech: '2010s', engines: [
      { id: 'leap', maker: 'CFM International', name: 'LEAP-1A', spools: 2, fanD: 1.98, blades: '18 woven carbon composite', bpr: 11, opr: 40, toKN: 143, weightKg: 2990, eis: 2016, tsfcPub: 0.51, tsfcNote: 'cruise',
        stages: [['Fan', 1, 'L'], ['Booster', 3, 'L'], ['HPC', 10, 'H'], ['HPT', 2, 'H'], ['LPT', 7, 'L']],
        notes: ['Direct-drive fan: the LP turbine and fan share one speed, so the LPT needs 7 stages.', 'Ceramic matrix composite turbine shroud and 3D-printed fuel nozzles to run hotter.'] },
      { id: 'gtf', maker: 'Pratt & Whitney', name: 'PW1127G', spools: 2, fanD: 2.06, blades: '20 hybrid metallic', bpr: 12.5, opr: 50, toKN: 120, weightKg: 2860, eis: 2016, tsfcPub: 0.463, tsfcNote: 'cruise, Wikipedia table',
        stages: [['Fan', 1, 'L'], ['LPC', 3, 'L'], ['HPC', 8, 'H'], ['HPT', 2, 'H'], ['LPT', 3, 'L']],
        notes: ['Geared turbofan: a 3:1 gearbox lets the fan turn slowly and the LP turbine fast, so only 3 LPT stages.', 'Highest bypass ratio of the pair; in service, powder-metal defects in HP turbine disks forced large inspection campaigns from 2023.'] },
    ] },
  ];
  const api = { TECH, ENGINES, COMPARE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else Object.assign(root, api);
})(typeof window !== 'undefined' ? window : globalThis);
