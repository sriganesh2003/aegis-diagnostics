// JavaScript Logic for Aegis Diagnostic Portal

document.addEventListener('DOMContentLoaded', () => {
    let patientsData = {};
    let activePatientId = null;
    let isNewPatientMode = false;

    // DOM Elements
    const patientList     = document.getElementById('patient-list');
    const searchInput     = document.getElementById('search-input');
    const btnNewPatient   = document.getElementById('btn-new-patient');
    const btnSavePatient  = document.getElementById('btn-save-patient');
    const activeIdBadge   = document.getElementById('active-id');
    const patientForm     = document.getElementById('patient-form');
    const saveToast       = document.getElementById('save-toast');

    // Panel views
    const idleView    = document.getElementById('idle-view');
    const loadingView = document.getElementById('loading-view');
    const errorView   = document.getElementById('error-view');
    const resultView  = document.getElementById('result-view');
    const statusBadge = document.getElementById('status-badge');
    const errorMsg    = document.getElementById('error-message');
    const rightPanel  = document.querySelector('.result-panel');

    // Result elements
    const predictedCondition  = document.getElementById('predicted-condition');
    const confidenceRing      = document.getElementById('confidence-ring');
    const confidenceValue     = document.getElementById('confidence-value');
    const contributingFactors = document.getElementById('contributing-factors');
    const recommendedAction   = document.getElementById('recommended-action');

    // ─────────────────────────────────────────────
    // 1. Fetch patient list from API
    // ─────────────────────────────────────────────
    async function loadPatients(selectId = null) {
        try {
            const response = await fetch('/api/patients');
            if (!response.ok) throw new Error('Failed to load patient records');
            patientsData = await response.json();
            renderPatientList(patientsData);
            // Auto-select the newly saved patient if an ID is given
            if (selectId && patientsData[selectId]) {
                selectPatient(selectId);
            }
        } catch (error) {
            patientList.innerHTML = `<div style="padding:10px;font-size:0.82rem;color:var(--color-danger)">
                Failed to load database. Ensure Flask is running.</div>`;
            console.error('Error fetching patients:', error);
        }
    }

    // ─────────────────────────────────────────────
    // 2. Render sidebar patient list (with search filter)
    // ─────────────────────────────────────────────
    function renderPatientList(data, filter = '') {
        patientList.innerHTML = '';
        const filtered = Object.entries(data).filter(([id, p]) => {
            const q = filter.toLowerCase();
            return id.toLowerCase().includes(q) || p.name.toLowerCase().includes(q);
        });

        if (filtered.length === 0) {
            patientList.innerHTML = `<div style="padding:14px;font-size:0.82rem;color:var(--text-muted);text-align:center">
                No patients found.</div>`;
            return;
        }

        filtered.forEach(([id, patient]) => {
            const wrapper = document.createElement('div');
            wrapper.className = 'patient-item-wrapper';

            const item = document.createElement('button');
            item.className = 'patient-item';
            if (activePatientId === id) item.classList.add('active');
            item.innerHTML = `
                <div class="patient-item-header">
                    <span class="patient-item-name">${patient.name}</span>
                    <span class="patient-item-id">${id}</span>
                </div>
                <div class="patient-item-meta">
                    Age: ${patient.demographics?.age ?? 'N/A'} | ${patient.demographics?.gender ?? 'N/A'}
                </div>`;
            item.addEventListener('click', () => selectPatient(id));

            const delBtn = document.createElement('button');
            delBtn.className = 'btn-delete-patient';
            delBtn.title = `Delete ${patient.name}`;
            delBtn.innerHTML = '🗑️';
            delBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deletePatient(id, patient.name);
            });

            wrapper.appendChild(item);
            wrapper.appendChild(delBtn);
            patientList.appendChild(wrapper);
        });
    }

    // ─────────────────────────────────────────────
    // 3. Select patient → populate form
    // ─────────────────────────────────────────────
    function selectPatient(id) {
        activePatientId = id;
        setNewPatientMode(false);

        document.querySelectorAll('.patient-item').forEach(el => {
            el.classList.toggle('active', el.querySelector('.patient-item-id').textContent === id);
        });

        const patient = patientsData[id];
        if (!patient) return;

        activeIdBadge.textContent = id;
        activeIdBadge.style.backgroundColor = '#dbeafe';
        activeIdBadge.style.color = 'var(--color-primary)';

        document.getElementById('name').value       = patient.name ?? '';
        document.getElementById('age').value        = patient.demographics?.age ?? '';
        document.getElementById('gender').value     = patient.demographics?.gender ?? '';
        document.getElementById('occupation').value = patient.demographics?.occupation ?? '';
        document.getElementById('location').value   = patient.demographics?.location ?? '';
        document.getElementById('history').value    = (patient.history ?? []).join(', ');
        document.getElementById('medications').value= (patient.previous_medications ?? []).join(', ');
        document.getElementById('symptoms').value   = (patient.symptoms ?? []).join(', ');
        document.getElementById('vital-temp').value = patient.vitals?.temperature ?? '';
        document.getElementById('vital-hr').value   = patient.vitals?.heart_rate ?? '';
        document.getElementById('vital-bp').value   = patient.vitals?.blood_pressure ?? '';
        document.getElementById('vital-o2').value   = patient.vitals?.oxygen_saturation ?? '';

        showOutputState('idle');
    }

    // ─────────────────────────────────────────────
    // 4. Toggle new-patient mode (shows/hides Save button)
    // ─────────────────────────────────────────────
    function setNewPatientMode(on) {
        isNewPatientMode = on;
        btnSavePatient.classList.toggle('hidden', !on);
    }

    // ─────────────────────────────────────────────
    // 5. "Add Custom Patient" button
    // ─────────────────────────────────────────────
    btnNewPatient.addEventListener('click', () => {
        activePatientId = null;
        activeIdBadge.textContent = 'New Profile';
        activeIdBadge.style.backgroundColor = '#f3f4f6';
        activeIdBadge.style.color = 'var(--text-main)';

        document.querySelectorAll('.patient-item').forEach(el => el.classList.remove('active'));
        patientForm.reset();
        setNewPatientMode(true);
        showOutputState('idle');

        // Focus first field
        document.getElementById('name').focus();
    });

    // ─────────────────────────────────────────────
    // 6. "Save Patient to Database" button
    // ─────────────────────────────────────────────
    btnSavePatient.addEventListener('click', async () => {
        const name = document.getElementById('name').value.trim();
        if (!name) {
            showToast('⚠️ Please enter a patient name before saving.', 'warning');
            return;
        }

        const parseList = t => t.split(',').map(s => s.trim()).filter(Boolean);

        const payload = buildPayload();

        btnSavePatient.disabled = true;
        btnSavePatient.textContent = 'Saving...';

        try {
            const response = await fetch('/api/patients', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await response.json();

            if (!response.ok) throw new Error(result.error || 'Failed to save patient.');

            showToast(`✅ Patient saved as ${result.id}`, 'success');
            // Reload sidebar and auto-select the new patient
            await loadPatients(result.id);
            setNewPatientMode(false);

        } catch (err) {
            showToast(`❌ ${err.message}`, 'error');
            console.error('Save failed:', err);
        } finally {
            btnSavePatient.disabled = false;
            btnSavePatient.innerHTML = '<span>💾</span> Save Patient to Database';
        }
    });

    // ─────────────────────────────────────────────
    // 6b. Delete Patient from Database
    // ─────────────────────────────────────────────
    async function deletePatient(id, name) {
        if (!confirm(`Delete patient "${name}" (${id}) from the database?\nThis action cannot be undone.`)) return;

        try {
            const response = await fetch(`/api/patients/${id}`, { method: 'DELETE' });
            const result   = await response.json();

            if (!response.ok) throw new Error(result.error || 'Delete failed.');

            showToast(`🗑️ Patient ${id} removed from database.`, 'success');

            // If the deleted patient was active, reset the form
            if (activePatientId === id) {
                activePatientId = null;
                activeIdBadge.textContent = 'New Profile';
                activeIdBadge.style.backgroundColor = '#f3f4f6';
                activeIdBadge.style.color = 'var(--text-main)';
                patientForm.reset();
                setNewPatientMode(false);
                showOutputState('idle');
            }

            await loadPatients();

        } catch (err) {
            showToast(`❌ ${err.message}`, 'error');
            console.error('Delete failed:', err);
        }
    }

    // ─────────────────────────────────────────────
    // 7. Live Search
    // ─────────────────────────────────────────────
    searchInput.addEventListener('input', e => {
        renderPatientList(patientsData, e.target.value);
    });

    // ─────────────────────────────────────────────
    // 8. Shared helper: build payload from current form values
    // ─────────────────────────────────────────────
    function buildPayload() {
        const parseList = t => t.split(',').map(s => s.trim()).filter(Boolean);

        const payload = {
            name: document.getElementById('name').value.trim(),
            demographics: {
                age:        parseInt(document.getElementById('age').value) || 0,
                gender:     document.getElementById('gender').value,
                occupation: document.getElementById('occupation').value.trim(),
                location:   document.getElementById('location').value.trim()
            },
            history:              parseList(document.getElementById('history').value),
            previous_medications: parseList(document.getElementById('medications').value),
            symptoms:             parseList(document.getElementById('symptoms').value),
            vitals: {}
        };

        const temp = document.getElementById('vital-temp').value;
        const hr   = document.getElementById('vital-hr').value;
        const bp   = document.getElementById('vital-bp').value;
        const o2   = document.getElementById('vital-o2').value;

        if (temp) payload.vitals.temperature    = isNaN(temp) ? temp : parseFloat(temp);
        if (hr)   payload.vitals.heart_rate     = isNaN(hr)   ? hr   : parseInt(hr);
        if (bp)   payload.vitals.blood_pressure = bp;
        if (o2)   payload.vitals.oxygen_saturation = o2;

        return payload;
    }

    // ─────────────────────────────────────────────
    // 9. Panel state controller
    // ─────────────────────────────────────────────
    function showOutputState(state) {
        idleView.classList.add('hidden');
        loadingView.classList.add('hidden');
        errorView.classList.add('hidden');
        resultView.classList.add('hidden');
        rightPanel.classList.remove('active-prediction');

        const map = {
            idle:    { el: idleView,    text: 'Awaiting',    cls: 'status-indicator-idle' },
            loading: { el: loadingView, text: 'Analyzing…',  cls: 'status-indicator-running' },
            error:   { el: errorView,   text: 'Error',       cls: 'status-indicator-error' },
            result:  { el: resultView,  text: 'Diagnosed',   cls: 'status-indicator-success' }
        };

        const s = map[state];
        if (s) {
            s.el.classList.remove('hidden');
            statusBadge.textContent = s.text;
            statusBadge.className   = s.cls;
            if (state === 'result') rightPanel.classList.add('active-prediction');
        }
    }

    // ─────────────────────────────────────────────
    // 10. Toast notification helper
    // ─────────────────────────────────────────────
    function showToast(message, type = 'success') {
        saveToast.textContent = message;
        saveToast.className = `toast toast-${type}`;
        saveToast.classList.remove('hidden');
        clearTimeout(saveToast._timer);
        saveToast._timer = setTimeout(() => saveToast.classList.add('hidden'), 3500);
    }

    // ─────────────────────────────────────────────
    // 11. Form submit → Diagnose
    // ─────────────────────────────────────────────
    patientForm.addEventListener('submit', async e => {
        e.preventDefault();
        showOutputState('loading');

        const payload = buildPayload();

        try {
            const response = await fetch('/api/predict', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await response.json();
            if (!response.ok) throw new Error(result.error || 'Server error.');

            predictedCondition.textContent = result.predicted_condition;
            recommendedAction.textContent  = result.recommended_action;

            contributingFactors.innerHTML = '';
            (result.contributing_factors || []).forEach(f => {
                const li = document.createElement('li');
                li.textContent = f;
                contributingFactors.appendChild(li);
            });

            const score      = result.confidence_score || 0;
            const percentage = Math.round(score * 100);
            confidenceRing.setAttribute('stroke-dasharray', `${percentage}, 100`);
            confidenceValue.textContent = `${percentage}%`;

            confidenceRing.className.baseVal = 'circle';
            if (score >= 0.8)      confidenceRing.classList.add('risk-low');
            else if (score >= 0.5) confidenceRing.classList.add('risk-med');
            else                   confidenceRing.classList.add('risk-high');

            showOutputState('result');

        } catch (err) {
            errorMsg.textContent = err.message;
            showOutputState('error');
            console.error('Diagnosis request failed:', err);
        }
    });

    // ─────────────────────────────────────────────
    // Init
    // ─────────────────────────────────────────────
    loadPatients();
});
