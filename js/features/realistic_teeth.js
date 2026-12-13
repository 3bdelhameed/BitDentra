// ══════════════════════════════════════════════════════════════════
//  realistic_teeth.js — Realistic anatomical tooth drawings (FDI)
//
//  One shared renderer for the patient dental chart (getToothSVG)
//  and the tooth picker in the treatment form.
//   • Buccal/labial view with anatomical crown & root shapes:
//     incisors, canines, premolars (14/24 two roots), upper molars
//     (3 roots), lower molars (2 roots), wisdom teeth (fused roots).
//   • Enamel / dentin shading, incisal translucency, highlights.
//   • Conditions drawn realistically but keep the legend colours:
//     treated=filling, decay=caries, crown_work=cap, root_canal=RCT,
//     implant=screw, bridge=pontic/connectors, fracture=crack, missing.
//  Display-only: does not change any data. Unique gradient IDs per
//  SVG, so many teeth on one page never clash.
// ══════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    const TYPE = {
        18: 'wisdom', 17: 'molar', 16: 'molar', 15: 'premolar2', 14: 'premolar1',
        13: 'canine', 12: 'lateral', 11: 'central',
        21: 'central', 22: 'lateral', 23: 'canine',
        24: 'premolar1', 25: 'premolar2', 26: 'molar', 27: 'molar', 28: 'wisdom',
        48: 'wisdom', 47: 'molar', 46: 'molar', 45: 'premolar2', 44: 'premolar1',
        43: 'canine', 42: 'lateral', 41: 'central',
        31: 'central', 32: 'lateral', 33: 'canine',
        34: 'premolar1', 35: 'premolar2', 36: 'molar', 37: 'molar', 38: 'wisdom'
    };

    // Legend colours (same meaning as before)
    const COND = {
        healthy:    { ol: '#b39a6b', tint: null },
        treated:    { ol: '#ef4444', tint: '#ef4444' },
        crown_work: { ol: '#f59e0b', tint: '#f59e0b' },
        root_canal: { ol: '#8b5cf6', tint: '#8b5cf6' },
        implant:    { ol: '#10b981', tint: '#10b981' },
        bridge:     { ol: '#3b82f6', tint: '#3b82f6' },
        decay:      { ol: '#a16207', tint: '#a16207' },
        fracture:   { ol: '#f97316', tint: '#f97316' },
        missing:    { ol: '#94a3b8', tint: null }
    };

    // ── Shapes, drawn for an UPPER tooth of quadrant 1, crown at the
    //    bottom (occlusal y≈67), CEJ ≈ y40, roots up to y≈3.
    //    Mesial side faces +x (towards the midline). ViewBox 40×70.
    //    Other quadrants are produced by mirroring.
    //    Each: crown, roots (array), back (palatal root, optional),
    //          canals (root-canal lines), cej (enamel line), grooves,
    //          fill (restoration patch), crack, decay spots.
    const U = {
        central: {
            crown: 'M13.2,40.5 Q20,36.4 27.4,40.2 C28.6,47 29.2,55.5 28.9,62.6 Q28.7,66.6 25.6,67.2 L15,67.4 Q11.6,67.1 11.4,63.2 C11.1,56 11.7,47.3 13.2,40.5 Z',
            roots: ['M13.6,41.5 C13.2,31 14.6,18 18.2,7.6 Q20.3,3.2 22.5,7.4 C25.9,17.8 27.1,30.8 26.8,41.5 Z'],
            canals: ['M20.3,40 C20.2,30 20.1,18 20.3,8.5'],
            cej: 'M13.2,40.5 Q20,36.4 27.4,40.2',
            grooves: ['M17.4,45 C17.1,52 17.2,59 17.6,64.5', 'M23.4,45 C23.6,52 23.6,59 23.3,64.5'],
            incisal: 'M11.6,62.4 Q12,66.9 15,67.3 L25.6,67.2 Q28.6,66.7 28.8,62.2 Q20,64.6 11.6,62.4 Z',
            fill: 'M15,58 Q20,55.2 26,58 L26,66 Q20,67 15,66 Z',
            crack: 'M22.5,45 L19.6,51 L22.2,55 L19.4,61.5',
            decay: [[16.4, 59.5, 2.0], [24.3, 61.8, 1.3]],
            hi: 'M15,44 C14.4,50 14.4,56 15.2,61'
        },
        lateral: {
            crown: 'M14.2,41.2 Q20,37.6 26.3,41 C27.6,47 28,54 27.6,60 Q27,65.6 23.4,66 L16.6,66.1 Q13.2,65.5 12.8,60.6 C12.4,54.5 12.9,47.2 14.2,41.2 Z',
            roots: ['M14.6,42 C14.2,32 14.8,20 16.6,10 Q17.4,5.6 19,7.2 Q20.6,9.6 21.6,13 C24.2,22 25.9,32 25.9,42 Z'],
            canals: ['M20.1,40.5 C20,31 19.4,20 18,10'],
            cej: 'M14.2,41.2 Q20,37.6 26.3,41',
            grooves: ['M17.6,46 C17.4,52 17.6,58 18,63', 'M22.8,46 C23,52 23,58 22.6,63'],
            incisal: 'M13,59.8 Q13.4,65.4 16.6,66 L23.4,66 Q27,65.5 27.5,59.6 Q20,62.2 13,59.8 Z',
            fill: 'M15.5,57 Q20,54.6 25,57 L25,64.8 Q20,65.8 15.5,64.8 Z',
            crack: 'M22,45 L19.4,50.5 L21.8,54.5 L19.2,60.5',
            decay: [[16.4, 58.5, 1.8], [23.6, 60.5, 1.2]],
            hi: 'M15.6,45 C15.1,50.5 15.1,55.5 15.8,60'
        },
        canine: {
            crown: 'M13.2,39.6 Q20,35.6 27,39.4 C28.6,45 29.4,51.8 28.7,57.2 C28.2,60.2 25.6,62.6 23.6,64.8 Q21.6,67.2 20.6,68.6 Q20,69.3 19.3,68.5 Q18,66.8 15.8,64.4 C13.6,62 11.6,59.6 11.4,56.6 C11,51.2 11.8,45 13.2,39.6 Z',
            roots: ['M13.6,40.6 C13.1,29 14.6,15 18.1,5.2 Q20,1.2 21.9,5 C25.6,14.8 27.1,29 26.6,40.6 Z'],
            canals: ['M20,39.5 C20,28 20,15 20,5.5'],
            cej: 'M13.2,39.6 Q20,35.6 27,39.4',
            grooves: ['M20.2,44 C20,51 20,58 20.1,66', 'M16.2,46 C15.8,52 16.2,58 17.4,62.5', 'M24.2,46 C24.6,52 24.2,58 23.1,62.5'],
            incisal: null,
            fill: 'M16.5,55 Q20,52.6 24,55 L22.4,63.6 Q20,65.6 17.8,63.6 Z',
            crack: 'M22.6,44 L19.8,50 L22.2,54.2 L19.7,60',
            decay: [[16.6, 57.5, 1.9], [23.4, 58.8, 1.3]],
            hi: 'M15.2,43 C14.6,49 14.8,55 16.2,60'
        },
        premolar1: { // upper first premolar: buccal + palatal roots
            crown: 'M13.4,40.6 Q20,37 26.8,40.4 C28.4,46 29,52 28.4,57.4 C27.8,60.6 25.4,62.6 23.4,64.6 Q21.4,66.6 20.4,67.6 Q19.8,68.1 19.2,67.5 Q18,66.2 16.2,64.4 C14,62.4 11.8,60.4 11.4,57.2 C11,52 11.8,46 13.4,40.6 Z',
            roots: ['M13.8,41.4 C13.6,35 14,29 14.8,24 C15.4,18.4 15.6,13.4 16.3,10.2 Q17.1,7.1 18.1,10 C18.7,13.5 19,18 19.4,22.2 Q20,23.6 20.6,22.2 C21,18 21.4,13.4 22,10 Q22.9,7 23.7,10.2 C24.4,13.4 24.6,18.4 25.2,24 C26,29 26.4,35 26.2,41.4 Z'],
            back: null,
            canals: ['M18.6,40 C18.2,32 17.6,22 17.2,11', 'M21.4,40 C21.8,32 22.4,22 22.8,11'],
            cej: 'M13.4,40.6 Q20,37 26.8,40.4',
            grooves: ['M20.2,45 C20,52 20.1,59 20.2,65', 'M16.6,47 C16.2,53 16.8,59 17.8,62.5', 'M23.8,47 C24.2,53 23.6,59 22.6,62.5'],
            fill: 'M16,56 Q20,53.5 24.2,56 L22.6,63.4 Q20,65.4 17.6,63.4 Z',
            crack: 'M22.6,45 L19.8,51 L22.2,55 L19.7,61',
            decay: [[17, 58.6, 1.9], [23.4, 59.6, 1.2]],
            hi: 'M15.4,44 C14.8,50 15,55.5 16.4,60'
        },
        premolar2: { // single root
            crown: 'M13.4,40.6 Q20,37 26.8,40.4 C28.4,46 29,52 28.4,57.2 C27.8,60.4 25.4,62.6 23.4,64.4 Q21.4,66.2 20.4,67.2 Q19.8,67.7 19.2,67.1 Q18,65.8 16.2,64.2 C14,62.4 11.8,60.4 11.4,57.2 C11,52 11.8,46 13.4,40.6 Z',
            roots: ['M14,41.4 C13.6,31 14.8,19 17.6,9.4 Q19.8,4.6 22,9.2 C25,19 26.4,31 26,41.4 Z'],
            canals: ['M20,40 C20,31 19.9,20 19.8,9.5'],
            cej: 'M13.4,40.6 Q20,37 26.8,40.4',
            grooves: ['M20.2,45 C20,52 20.1,59 20.2,64.6', 'M16.6,47 C16.2,53 16.8,59 17.8,62.2', 'M23.8,47 C24.2,53 23.6,59 22.6,62.2'],
            fill: 'M16,56 Q20,53.5 24.2,56 L22.6,63.2 Q20,65 17.6,63.2 Z',
            crack: 'M22.6,45 L19.8,51 L22.2,55 L19.7,61',
            decay: [[17, 58.6, 1.9], [23.4, 59.6, 1.2]],
            hi: 'M15.4,44 C14.8,50 15,55.5 16.4,60'
        },
        molar: { // upper molar: MB + DB roots, palatal root behind
            crown: 'M9.4,41 Q20,37.2 30.8,41 C32.4,46.6 33,53.4 32.4,58.8 Q31.9,63.9 28.6,65.2 Q25.4,66.4 22.6,64.4 Q21,63.2 20,63.3 Q19,63.2 17.4,64.4 Q14.6,66.4 11.4,65.2 Q8.1,63.9 7.6,58.8 C7,53.4 7.6,46.6 9.4,41 Z',
            roots: ['M9.8,41.6 C9.7,37.6 10,34.4 10.4,31.4 C10.4,24 10.9,17 12.2,12.2 Q13.5,8.6 15,11.6 C16.6,17.4 17.4,24.4 18.4,30.6 Q20,33.6 21.6,30.6 C22.6,23.8 24.2,16.6 26.6,10.6 Q28.2,7.4 29.5,10.8 C30.4,16.4 30.1,23.6 29.6,30.6 C30,34 30.3,37.6 30.2,41.6 Z'],
            back: 'M15.2,40 C15.4,29 17.4,15 19.6,6.4 Q20.8,3.4 22,6.4 C24.2,15 25.4,29 25.2,40 Z',
            canals: ['M13.6,40 C13.2,32 13.2,22 13.6,12.5', 'M26.2,40 C26.8,32 27.4,22 28,12', 'M20,40 C20,30 20.4,17 20.8,7.5'],
            cej: 'M9.4,41 Q20,37.2 30.8,41',
            grooves: ['M20,44 C19.8,50 19.9,56 20,62.6', 'M13.4,49 C14,55 14.2,59.5 13.8,63', 'M26.6,49 C26,55 25.8,59.5 26.2,63'],
            fill: 'M12.4,55.6 Q20,52.4 27.6,55.6 L27.4,62.6 Q24.6,64.8 20,62.6 Q15.4,64.8 12.6,62.6 Z',
            crack: 'M23.6,44 L19.6,50.5 L23,55 L19.3,61.5',
            decay: [[14.6, 58.6, 2.2], [24.6, 60.2, 1.6], [20, 55.2, 1.1]],
            hi: 'M11.2,44.6 C10.6,50.6 10.8,56 12,60.6'
        },
        wisdom: { // smaller molar, fused conical roots
            crown: 'M10.4,41.6 Q20,38.2 29.8,41.6 C31.2,46.8 31.6,52.8 31,57.8 Q30.4,62.6 27.4,63.6 Q24.6,64.6 22.2,62.8 Q21,61.9 20,62 Q19,61.9 17.8,62.8 Q15.4,64.6 12.6,63.6 Q9.6,62.6 9,57.8 C8.4,52.8 8.8,46.8 10.4,41.6 Z',
            roots: ['M10.8,42 C10.6,35 11.6,27 13.6,20 C15.2,14.6 17,11 19.2,9.6 Q21.4,8.6 23.2,10.8 C25.6,14 27.4,20 28.4,27 C29.2,33 29.4,38 29.2,42 Z'],
            canals: ['M17.2,40 C17,32 17.6,22 19,13.5', 'M22.8,40 C23,32 22.8,22 21.8,13.5'],
            cej: 'M10.4,41.6 Q20,38.2 29.8,41.6',
            grooves: ['M20,44.6 C19.8,50 19.9,55.4 20,61.4', 'M20.4,26 C20.6,20 20.4,16 20,12'],
            fill: 'M13,54.6 Q20,51.6 27,54.6 L26.8,61 Q24.2,63 20,61 Q15.8,63 13.2,61 Z',
            crack: 'M23.2,44.6 L19.6,50.4 L22.8,54.6 L19.4,60.4',
            decay: [[15, 57.4, 2.0], [24.4, 58.6, 1.4]],
            hi: 'M12,45 C11.4,50.4 11.6,55 12.8,59'
        }
    };

    // Lower teeth (same canonical orientation, then flipped vertically).
    const L = {
        central: {
            crown: 'M15.2,40.6 Q20,37.8 24.8,40.4 C25.8,47 26.2,55 26,62 Q25.8,66.4 23.4,66.8 L16.6,66.9 Q14.2,66.4 14,62.4 C13.8,55.4 14.2,47.2 15.2,40.6 Z',
            roots: ['M15.5,41.5 C15.2,31 16,19 18.2,9 Q20,4.6 21.8,8.8 C24,19 24.8,31 24.5,41.5 Z'],
            canals: ['M20,40 C20,31 20,20 20,9'],
            cej: 'M15.2,40.6 Q20,37.8 24.8,40.4',
            grooves: ['M18.2,46 C18,52 18.1,58 18.4,63.6', 'M21.8,46 C22,52 21.9,58 21.6,63.6'],
            incisal: 'M14.1,61.8 Q14.3,66.4 16.6,66.8 L23.4,66.8 Q25.8,66.4 25.9,61.6 Q20,63.8 14.1,61.8 Z',
            fill: 'M16.2,58 Q20,55.8 23.8,58 L23.8,65.6 Q20,66.4 16.2,65.6 Z',
            crack: 'M21.6,45 L19.2,50.5 L21.4,54.6 L19,61',
            decay: [[17.2, 60, 1.5], [22.6, 61.6, 1.1]],
            hi: 'M16.4,44.6 C16,50 16,56 16.6,61'
        },
        lateral: {
            crown: 'M14.8,40.6 Q20,37.6 25.4,40.4 C26.4,47 26.8,55 26.5,62 Q26.3,66.4 23.6,66.8 L16.4,66.9 Q13.8,66.4 13.6,62.4 C13.3,55.4 13.8,47.2 14.8,40.6 Z',
            roots: ['M15.1,41.5 C14.8,31 15.8,19 18.1,8.4 Q20,4 21.9,8.2 C24.2,19 25.1,31 24.9,41.5 Z'],
            canals: ['M20,40 C20,31 20,20 20,8.5'],
            cej: 'M14.8,40.6 Q20,37.6 25.4,40.4',
            grooves: ['M18,46 C17.8,52 17.9,58 18.2,63.6', 'M22.2,46 C22.4,52 22.3,58 22,63.6'],
            incisal: 'M13.7,61.8 Q13.9,66.4 16.4,66.8 L23.6,66.8 Q26.3,66.4 26.4,61.6 Q20,63.8 13.7,61.8 Z',
            fill: 'M16,58 Q20,55.8 24,58 L24,65.6 Q20,66.4 16,65.6 Z',
            crack: 'M21.8,45 L19.2,50.5 L21.6,54.6 L19,61',
            decay: [[17, 60, 1.6], [23, 61.6, 1.1]],
            hi: 'M16,44.6 C15.6,50 15.6,56 16.2,61'
        },
        canine: {
            crown: 'M13.8,39.8 Q20,36.2 26.4,39.6 C27.8,45 28.4,51.6 27.8,56.8 C27.4,59.8 25.2,62.2 23.4,64.4 Q21.6,66.8 20.6,68.2 Q20,68.9 19.4,68.1 Q18.2,66.4 16.2,64 C14.2,61.6 12.4,59.4 12.2,56.4 C11.8,51.2 12.6,45 13.8,39.8 Z',
            roots: ['M14.2,40.8 C13.8,29 15,16 18,6.4 Q20,2 22,6.2 C25.2,16 26.3,29 25.9,40.8 Z'],
            canals: ['M20,39.5 C20,28 20,16 20,6.5'],
            cej: 'M13.8,39.8 Q20,36.2 26.4,39.6',
            grooves: ['M20.2,44 C20,51 20,58 20.1,65.6', 'M16.6,46 C16.2,52 16.6,58 17.6,62.2', 'M23.8,46 C24.2,52 23.8,58 22.8,62.2'],
            incisal: null,
            fill: 'M16.8,55 Q20,52.8 23.6,55 L22.2,63.4 Q20,65.2 18,63.4 Z',
            crack: 'M22.4,44 L19.8,50 L22,54.2 L19.6,60',
            decay: [[17, 57.5, 1.8], [23, 58.8, 1.2]],
            hi: 'M15.6,43 C15,49 15.2,55 16.4,60'
        },
        premolar1: {
            crown: 'M13.8,40.6 Q20,37.2 26.4,40.4 C27.8,46 28.4,52 27.8,57.2 C27.2,60.4 25,62.6 23.2,64.4 Q21.4,66.3 20.4,67.3 Q19.8,67.8 19.2,67.2 Q18,65.9 16.4,64.2 C14.4,62.4 12.6,60.4 12.2,57.2 C11.8,52 12.4,46 13.8,40.6 Z',
            roots: ['M14.2,41.4 C13.8,31 15,19 17.8,8.8 Q19.9,4.2 22,8.6 C25,19 26.2,31 25.8,41.4 Z'],
            canals: ['M20,40 C20,31 20,20 20,9'],
            cej: 'M13.8,40.6 Q20,37.2 26.4,40.4',
            grooves: ['M20.2,45 C20,52 20.1,59 20.2,64.8', 'M16.8,47 C16.4,53 17,59 18,62.2', 'M23.4,47 C23.8,53 23.2,59 22.4,62.2'],
            fill: 'M16.4,56 Q20,53.6 23.8,56 L22.4,63.2 Q20,65 17.8,63.2 Z',
            crack: 'M22.4,45 L19.8,51 L22,55 L19.6,61',
            decay: [[17.2, 58.6, 1.8], [23, 59.6, 1.2]],
            hi: 'M15.6,44 C15,50 15.2,55.5 16.6,60'
        },
        premolar2: {
            crown: 'M13.4,40.6 Q20,37 26.8,40.4 C28.4,46 29,52 28.4,57.4 Q28,60.8 25.6,62.6 Q23.6,64.2 22.4,63.6 Q21.2,62.9 20,63.6 Q18.8,64.4 17.2,63.6 Q15.4,64.4 13.8,62.4 Q11.8,60.6 11.4,57.4 C11,52 11.8,46 13.4,40.6 Z',
            roots: ['M14,41.4 C13.6,31 14.8,19 17.6,9 Q19.9,4.4 22.2,8.8 C25.2,19 26.4,31 26,41.4 Z'],
            canals: ['M20,40 C20,31 20,20 20,9'],
            cej: 'M13.4,40.6 Q20,37 26.8,40.4',
            grooves: ['M20,45 C19.8,51 19.9,57 20,62.8', 'M16.6,48 C16.4,53 16.8,58 17.2,61.6', 'M23.6,48 C23.8,53 23.4,58 23,61.6'],
            fill: 'M15.6,55.4 Q20,52.8 24.6,55.4 L24.2,61.6 Q20,63.6 15.8,61.6 Z',
            crack: 'M22.6,45 L19.8,51 L22.2,55 L19.7,61',
            decay: [[16.8, 57.6, 1.8], [23.4, 58.6, 1.3]],
            hi: 'M15.4,44 C14.8,50 15,55.5 16.2,59.6'
        },
        molar: { // lower molar: mesial + distal roots, 3 buccal cusps
            crown: 'M8.6,41 Q20,37.4 31.6,41 C33.2,46.6 33.6,53.4 33,58.8 Q32.4,63.8 29.4,64.9 Q26.8,65.8 24.8,63.9 Q23.6,62.8 22.4,63.8 Q19.8,66 16.8,64 Q15.4,63 14,63.9 Q11.6,65.6 9.6,64.4 Q7.4,63 7.2,58.8 C6.6,53.4 7,46.6 8.6,41 Z',
            roots: ['M9,41.6 C9,37 9.4,33.6 10,30.6 C10.2,23 11,16 12.6,10.6 Q14.2,6.6 15.8,10.2 C17,16.4 17.6,23.4 18.4,29.6 Q20,32.4 21.6,29.6 C22.4,23.2 23.4,16.2 25,10.2 Q26.6,6.6 28.2,10.6 C29.6,16 30.2,23 30.2,30.6 C30.7,33.6 31,37 31,41.6 Z'],
            canals: ['M13.8,40 C13.6,32 13.6,21 14.2,11', 'M26.2,40 C26.4,32 26.4,21 25.8,11'],
            cej: 'M8.6,41 Q20,37.4 31.6,41',
            grooves: ['M22.4,44 C22.2,50 22.3,56 22.4,62.8', 'M14.2,46 C14,52 14.1,57 14,62.6', 'M20.4,22 C20.4,16 20.2,12 20,9'],
            fill: 'M11.6,55.4 Q20,52.2 28.6,55.4 L28.6,62.2 Q25.6,64.4 22.4,62.6 Q18.6,64.6 15,62.8 Q12.6,64 11.8,62.2 Z',
            crack: 'M24.4,44 L20.2,50.6 L23.8,55 L19.8,61.6',
            decay: [[16.4, 58.6, 2.2], [26.4, 60, 1.6], [21, 55.2, 1.1]],
            hi: 'M10.6,44.6 C10,50.6 10.2,56 11.4,60.6'
        },
        wisdom: {
            crown: 'M9.8,41.6 Q20,38.2 30.4,41.6 C31.8,46.8 32.2,52.8 31.6,57.8 Q31,62.4 28.2,63.4 Q25.8,64.2 24,62.6 Q22.8,61.6 21.6,62.6 Q19,64.6 16.4,62.8 Q15,61.8 13.6,62.8 Q11.4,64 10,62.8 Q8,61.6 7.8,57.8 C7.4,52.8 8.2,46.8 9.8,41.6 Z',
            roots: ['M10.2,42 C10,35 11,27 12.8,20 C14.2,14.8 16,11.4 18.6,10.4 Q21.6,9.6 23.8,11.8 C26.4,15 28.2,21 29.2,27.6 C30,33 30.1,38 29.8,42 Z'],
            canals: ['M16.8,40 C16.6,32 17,22 18.4,14', 'M23.2,40 C23.4,32 23.2,22 22.4,14'],
            cej: 'M9.8,41.6 Q20,38.2 30.4,41.6',
            grooves: ['M21.6,44.6 C21.4,50 21.5,55.4 21.6,61.4', 'M20.4,27 C20.6,21 20.4,16 20,12.6'],
            fill: 'M12.6,54.6 Q20,51.6 27.6,54.6 L27.4,60.8 Q24.6,62.8 21.6,61 Q17.8,62.8 13,60.8 Z',
            crack: 'M23.6,44.6 L19.8,50.4 L23,54.6 L19.6,60.4',
            decay: [[15.4, 57.4, 2.0], [25, 58.6, 1.4]],
            hi: 'M11.6,45 C11,50.4 11.2,55 12.4,59'
        }
    };

    let uid = 0;

    function quadrant(n) { return Math.floor(n / 10); }

    // Horizontal extent of a path (min/max x of its coordinate pairs)
    function xExtent(d) {
        const xs = [];
        d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (m, x) => { xs.push(parseFloat(x)); return m; });
        return xs.length ? [Math.min(...xs), Math.max(...xs)] : [8, 32];
    }

    /**
     * Realistic tooth SVG.
     * @param {number} num FDI number
     * @param {string} cond condition key (healthy, treated, decay, crown_work, root_canal, implant, bridge, fracture, missing)
     * @param {object} o { selected, width, height, viewBox, style, surfaces }
     */
    function realToothSVG(num, cond, o) {
        o = o || {};
        num = parseInt(num, 10);
        const q = quadrant(num);
        const upper = q === 1 || q === 2;
        const mirrorX = q === 2 || q === 3;            // left side of the patient
        const t = (upper ? U : L)[TYPE[num] || 'molar'] || U.molar;
        let c = COND[cond] ? cond : 'healthy';
        // surfaces marked (profile chart) → show as caries on a healthy tooth
        if (c === 'healthy' && o.surfaces && Object.keys(o.surfaces).some(k => o.surfaces[k])) c = 'decay';
        const sel = !!o.selected;
        const id = 'rt' + (++uid);
        const w = o.width || 36, h = o.height || 63, vb = o.viewBox || '0 0 40 70';
        const olColor = sel ? '#2563eb' : COND[c].ol;
        const olW = (c === 'healthy' && !sel) ? 0.7 : 1.15;

        // orientation: flip vertically for lower, horizontally for left side
        const sx = mirrorX ? -1 : 1, sy = upper ? 1 : -1;
        const tf = `translate(${mirrorX ? 40 : 0},${upper ? 0 : 70}) scale(${sx},${sy})`;

        const defs = `
<defs>
  <linearGradient id="${id}e" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#e3d8c2"/><stop offset="0.22" stop-color="#f6f1e6"/>
    <stop offset="0.5" stop-color="#fdfbf6"/><stop offset="0.8" stop-color="#f1eadb"/>
    <stop offset="1" stop-color="#d9ccb1"/>
  </linearGradient>
  <linearGradient id="${id}ev" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#e6d2a6" stop-opacity="0.75"/><stop offset="0.22" stop-color="#efe2c4" stop-opacity="0"/>
    <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#cdb27c"/><stop offset="0.3" stop-color="#e6d3a6"/>
    <stop offset="0.55" stop-color="#ecdcb6"/><stop offset="1" stop-color="#c4a670"/>
  </linearGradient>
  <linearGradient id="${id}rv" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#b8945c" stop-opacity="0.55"/><stop offset="0.5" stop-color="#b8945c" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="${id}i" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#cfd9e2" stop-opacity="0"/><stop offset="1" stop-color="#b8c8d6" stop-opacity="0.75"/>
  </linearGradient>
  <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#d97706"/><stop offset="0.35" stop-color="#fde68a"/>
    <stop offset="0.6" stop-color="#fef3c7"/><stop offset="1" stop-color="#b45309"/>
  </linearGradient>
  <linearGradient id="${id}ti" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#6b7280"/><stop offset="0.45" stop-color="#e5e7eb"/>
    <stop offset="1" stop-color="#4b5563"/>
  </linearGradient>
  <radialGradient id="${id}d" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#3f2a12"/><stop offset="0.6" stop-color="#6b4518"/>
    <stop offset="1" stop-color="#8a5a20" stop-opacity="0"/>
  </radialGradient>
  <clipPath id="${id}c"><path d="${t.crown}"/></clipPath>
</defs>`;

        let body = '';

        if (c === 'missing') {
            const ghost = `<g opacity="0.55">
              ${t.back ? `<path d="${t.back}" fill="none" stroke="#cbd5e1" stroke-width="0.7" stroke-dasharray="2 1.6"/>` : ''}
              ${t.roots.map(r => `<path d="${r}" fill="none" stroke="#cbd5e1" stroke-width="0.8" stroke-dasharray="2 1.6"/>`).join('')}
              <path d="${t.crown}" fill="#f8fafc" stroke="#94a3b8" stroke-width="0.9" stroke-dasharray="2 1.6"/>
            </g>`;
            const x = `<g stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round" opacity="0.8">
              <line x1="14" y1="45" x2="26" y2="62"/><line x1="26" y1="45" x2="14" y2="62"/></g>`;
            body = `<g transform="${tf}">${ghost}${x}</g>`;
            return wrap(w, h, vb, o.style, defs, body, sel, num, c);
        }

        const isImplant = c === 'implant';
        let roots = '';
        if (isImplant) {
            // titanium screw replaces the natural root
            const threads = [];
            for (let y = 14; y <= 36; y += 3) threads.push(`<path d="M14.6,${y} L25.4,${y - 1.4}" stroke="#374151" stroke-width="0.7" opacity="0.55"/>`);
            roots = `
              <path d="M14.2,41 L14.6,14 Q15,8.4 20,7 Q25,8.4 25.4,14 L25.8,41 Z" fill="url(#${id}ti)" stroke="#4b5563" stroke-width="0.6"/>
              ${threads.join('')}
              <rect x="13.4" y="37.4" width="13.2" height="4.4" rx="1" fill="#10b981" opacity="0.85"/>`;
        } else {
            roots =
                (t.back ? `<path d="${t.back}" fill="url(#${id}r)" stroke="#a88b58" stroke-width="0.5" opacity="0.85"/>
                           <path d="${t.back}" fill="#8b6c3a" opacity="0.18"/>` : '') +
                t.roots.map(r => `<path d="${r}" fill="url(#${id}r)" stroke="#a88b58" stroke-width="0.6" stroke-linejoin="round"/>
                                   <path d="${r}" fill="url(#${id}rv)"/>`).join('');
            if (c === 'root_canal') {
                roots += (t.canals || []).map(p => `<path d="${p}" fill="none" stroke="#7c3aed" stroke-width="1.5" stroke-linecap="round"/>
                    <path d="${p}" fill="none" stroke="#c4b5fd" stroke-width="0.5" stroke-linecap="round" opacity="0.9"/>`).join('');
            }
        }

        // Crown
        let crownFill = `url(#${id}e)`;
        let crown = `<path d="${t.crown}" fill="${crownFill}"/>
            <path d="${t.crown}" fill="url(#${id}ev)"/>
            ${t.incisal ? `<path d="${t.incisal}" fill="url(#${id}i)"/>` : ''}
            <g clip-path="url(#${id}c)" fill="none" stroke="#b9a37a" stroke-linecap="round">
              ${(t.grooves || []).map(g => `<path d="${g}" stroke-width="0.5" opacity="0.3"/>`).join('')}
            </g>
            <path d="${t.hi}" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>`;

        let overlay = '';
        switch (c) {
            case 'treated':
                overlay = `<g clip-path="url(#${id}c)"><path d="${t.fill}" fill="#fecaca" stroke="#ef4444" stroke-width="0.8"/>
                           <path d="${t.fill}" fill="#ffffff" opacity="0.25"/></g>`;
                break;
            case 'decay':
                overlay = `<g clip-path="url(#${id}c)">${(t.decay || []).map(([x, y, r]) =>
                    `<ellipse cx="${x}" cy="${y}" rx="${r * 1.2}" ry="${r}" fill="url(#${id}d)"/>`).join('')}</g>`;
                break;
            case 'crown_work':
                crown = `<path d="${t.crown}" fill="url(#${id}g)"/>
                    <path d="${t.cej}" fill="none" stroke="#92400e" stroke-width="1.1" stroke-linecap="round"/>
                    <path d="${t.hi}" fill="none" stroke="#fffbeb" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>`;
                break;
            case 'root_canal':
                overlay = `<g clip-path="url(#${id}c)"><ellipse cx="20" cy="${(t.crown === U.molar.crown || t.crown === L.molar.crown) ? 52 : 50}" rx="4.4" ry="3.6" fill="#ddd6fe" stroke="#8b5cf6" stroke-width="0.7"/></g>`;
                break;
            case 'bridge': {
                const [x0, x1] = xExtent(t.crown);
                overlay = `<path d="${t.crown}" fill="#93c5fd" opacity="0.38"/>
                    <rect x="${(x0 - 5.6).toFixed(1)}" y="49" width="6.4" height="5.6" rx="2.4" fill="#93c5fd" stroke="#3b82f6" stroke-width="0.7"/>
                    <rect x="${(x1 - 0.8).toFixed(1)}" y="49" width="6.4" height="5.6" rx="2.4" fill="#93c5fd" stroke="#3b82f6" stroke-width="0.7"/>`;
                break;
            }
            case 'fracture':
                overlay = `<g clip-path="url(#${id}c)"><path d="${t.crack}" fill="none" stroke="#7c2d12" stroke-width="1.1" stroke-linejoin="round"/>
                           <path d="${t.crack}" fill="none" stroke="#f97316" stroke-width="0.5" stroke-linejoin="round"/></g>`;
                break;
            case 'implant':
                overlay = `<path d="${t.crown}" fill="#ffffff" opacity="0.15"/>`;
                break;
        }

        const tint = sel ? `<path d="${t.crown}" fill="#60a5fa" opacity="0.28"/>` : '';
        const outline = `<path d="${t.crown}" fill="none" stroke="${olColor}" stroke-width="${olW}" stroke-linejoin="round"/>
            ${c !== 'crown_work' ? `<path d="${t.cej}" fill="none" stroke="#c4ab78" stroke-width="0.6" opacity="0.8"/>` : ''}`;

        body = `<g transform="${tf}">${roots}${crown}${overlay}${tint}${outline}</g>`;
        return wrap(w, h, vb, o.style, defs, body, sel, num, c);
    }

    function wrap(w, h, vb, style, defs, body, sel, num, c) {
        const st = style != null ? style
            : (sel ? 'filter:drop-shadow(0 0 4px rgba(37,99,235,0.75)) drop-shadow(0 1px 2px rgba(0,0,0,0.2))'
                   : 'filter:drop-shadow(0 1.5px 1.5px rgba(80,60,30,0.22))');
        return `<svg viewBox="${vb}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg" style="${st}" data-tooth="${num}" data-cond="${c}">${defs}${body}</svg>`;
    }

    window.realToothSVG = realToothSVG;

    // ── Patient chart (dental-chart.js) uses window/global getToothSVG ──
    window.getToothSVG = function (num, condition, isSelected, surfaces) {
        return realToothSVG(num, condition || 'healthy', { selected: isSelected, surfaces: surfaces || {}, width: 36, height: 63 });
    };
})();
