// ══════════════════════════════════════════════════════════════════
//  patient_form.js — Add-patient form behaviour
//   - female-only fields (pregnant / breastfeeding) shown only for Female
//   - pregnant and breastfeeding are mutually exclusive
//   - the form is reset each time the "Add patient" window opens
// ══════════════════════════════════════════════════════════════════

window.onGenderChange = function () {
    const gender = document.getElementById('patientGender')?.value;
    const femaleFields = document.getElementById('femaleOnlyFields');
    if (!femaleFields) return;
    if (gender === 'Female') {
        femaleFields.classList.remove('hidden');
        femaleFields.classList.add('grid');
    } else {
        femaleFields.classList.add('hidden');
        femaleFields.classList.remove('grid');
        const preg = document.getElementById('patientPregnant');
        const bf   = document.getElementById('patientBreastfeeding');
        if (preg) preg.checked = false;
        if (bf)   bf.checked   = false;
    }
};

document.addEventListener('DOMContentLoaded', function () {
    const pregnantCb      = document.getElementById('patientPregnant');
    const breastfeedingCb = document.getElementById('patientBreastfeeding');
    if (pregnantCb && breastfeedingCb) {
        pregnantCb.addEventListener('change', function () {
            if (this.checked) breastfeedingCb.checked = false;
        });
        breastfeedingCb.addEventListener('change', function () {
            if (this.checked) pregnantCb.checked = false;
        });
    }
});

(function () {
    const _origOpen = window.openModal;
    window.openModal = function (modalId, extra) {
        if (typeof _origOpen === 'function') _origOpen(modalId, extra);
        if (modalId !== 'addPatientModal') return;
        const ff = document.getElementById('femaleOnlyFields');
        if (ff) { ff.classList.add('hidden'); ff.classList.remove('grid'); }
        const gs = document.getElementById('patientGender');
        if (gs) gs.value = '';
        const pr = document.getElementById('patientPregnant');
        const bf = document.getElementById('patientBreastfeeding');
        if (pr) pr.checked = false;
        if (bf) bf.checked = false;
    };
})();
