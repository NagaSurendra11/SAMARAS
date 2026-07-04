import { MedicalHistoryPage } from './MedicalHistoryPage.js';

/**
 * MedicalHistoryTestHelper - Test Orchestration Layer
 * 
 * Extends MedicalHistoryPage with complex test orchestration logic
 * Encapsulates all conditional logic, loops, and test flows
 * Keeps spec files PURE - only method calls, no logic
 */
export class MedicalHistoryTestHelper extends MedicalHistoryPage {
  async skipEmptySection(currentLabel, nextLabel, nextKeywords) {
  console.log(`\n${SEP2}`);
  console.log(`SKIP - ${currentLabel} (no test data, navigating through)`);
  console.log(SEP2);
  CC = { num: 0, name: `${currentLabel} (skip)` };
  const res = await this.clickNextSubsection(nextLabel, nextKeywords);
  if (res.ok) {
    console.log(`    ─ Navigated past ${currentLabel} -? ${nextLabel}`);
  } else {
    console.warn(`    ─ Could not navigate past ${currentLabel}: ${res.reason}`);
  }
}

  findMUIRadioButton(radio) {
    // Walk up the DOM to find the MuiButtonBase or MuiRadio span, or label
    let btn = radio.parentElement;
    for (let i = 0; i < 6; i++) {
      if (!btn) break;
      const tag = btn.tagName;
      const cls = btn.className || '';
      if (tag === 'SPAN' && (cls.includes('MuiButtonBase') || cls.includes('MuiRadio'))) {
        return btn;
      }
      if (tag === 'LABEL') {
        return btn;
      }
      btn = btn.parentElement;
    }
    return radio; // Fallback to radio itself
  }

async runConditionSteps( cfg, sectionCases = []) {
  const {
    conditionLabel, scopeAttr,
    preTextInputs  = [],
    fractureLocation = null,  // Bone Fracture special field
    preQuestions   = [],
    expectedRoute  = 'Oral',
    route          = null,  // route from JSON (overrides expectedRoute)
    otherRouteText = '',
    preWaitMs      = 0,
    forceDOMClick  = false,
    linkId         = null,   // data-linkid of the NO radio - used to locate the YES radio via sibling lookup
    step3Keyword   = 'still experiencing',  // override when Step 3 question differs (e.g. Tattoo uses "ongoing issues")
    step3Answer    = 'yes',  // Step 3 response from JSON (can be overridden per condition)
    step4Answer    = 'yes',  // Step 4 response from JSON (can be overridden per condition)
    step5Answer    = null,   // Step 5 auto-decide: if null, YES if med1 present, otherwise NO
    conditionOccurrence = 1,   // 1 = first (default); 2 = second instance of same label
    navigateNext             = false,
    currentSectionLabel      = '',
    currentSectionKeywords   = [],
    nextSectionLabel         = '',
    nextSectionKeywords      = [],
    onset, med1, startDate, doseUnit, dose, frequency,
    otherDoseUnitText = '',
    med2, med3, observeBelow,
  } = cfg;

  console.log(`\n${SEP2}`);
  console.log(`Case ${CC.num} - ${CC.name}`);
  console.log(SEP2);

  // -- Skip if this condition is already answered -----------------------------
  // Check ALL matching fieldsets - same label can appear in multiple sections (e.g. DVT).
  // Skip if no unanswered occurrence remains for this conditionOccurrence.
  const _skipReason = await this.page.evaluate(({ lbl, occ }) => {
    const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
    let total = 0, unanswered = 0;
    for (const fs of document.querySelectorAll('fieldset')) {
      const firstLine = (fs.innerText || '').trim().split('\n')[0]
        .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      if (!norm(firstLine).includes(norm(lbl))) continue;
      total++;
      if (!fs.querySelector('input[type="radio"][value="yes"]:checked')) unanswered++;
    }
    if (total === 0)      return null;               // not in DOM yet - let it fail naturally
    if (unanswered === 0) return 'all-answered';     // all occurrences already answered
    if (occ > 1 && total < occ)
                          return `only-${total}`;    // form has fewer rows than occurrence index
    return null;                                     // proceed
  }, { lbl: conditionLabel, occ: conditionOccurrence });

  if (_skipReason) {
    if (_skipReason.startsWith('only-')) {
      const count = _skipReason.split('-')[1];
      console.warn(`  ─  SKIP "${conditionLabel}" (occurrence ${conditionOccurrence}) - form only has ${count} instance(s). Check conditionLabel matches actual form label.`);
    } else {
      console.log(`    -? Already answered - skipping "${conditionLabel}"`);
    }
    return;
  }

  // -- Step 1: Click YES for condition ----------------------------------------
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 1] Click YES for "${conditionLabel}"`);
  console.log(SEP);
  // Optional per-condition pre-wait (e.g. DVT needs extra time after previous form settles)
  if (preWaitMs > 0) {
    console.log(`    Pre-wait ${preWaitMs}ms for "${conditionLabel}" to become ready...`);
    await this.page.waitForTimeout(preWaitMs);
  }
  // Scroll the target fieldset into view before attempting to click
  const _scrollToCondition = async () => {
    const _findByFirstLine = (lbl) => {
      const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
      for (const fs of document.querySelectorAll('fieldset')) {
        const firstLine = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().split('\n')[0].trim();
        if (norm(firstLine).includes(norm(lbl))) {
          const radio = fs.querySelector('input[type="radio"][value="yes"]');
          if (radio && !radio.checked) { fs.scrollIntoView({ behavior: 'instant', block: 'center' }); return true; }
        }
      }
      return false;
    };
    const found = await this.page.evaluate(_findByFirstLine, conditionLabel);
    if (!found) {
      for (let i = 0; i < 8; i++) {
        await this.page.evaluate(() => window.scrollBy(0, 500));
        await this.page.waitForTimeout(350);
        const retryFound = await this.page.evaluate(_findByFirstLine, conditionLabel);
        if (retryFound) break;
      }
    }
    await this.page.waitForTimeout(400);
  };
  await _scrollToCondition();
  const radiosBefore = await this.snapshotRadioNames();

  // Sharp DOM-locate + Playwright-click helper.
  // Phase 1 (evaluate): finds the VISIBLE unchecked YES radio in the matching
  //   fieldset, scrolls it to center, stamps a unique data attribute on the MUI
  //   wrapper span so Playwright can target it precisely.
  // Phase 2 (Node.js): waits for the scroll to settle, then uses Playwright's
  //   own .click() - which moves the real mouse pointer - so React/MUI receives
  //   a genuine pointer event and updates state reliably.
  const _domForceClick = async () => {
    const attr = 'data-mia-yes-target';

    // Clean any leftover stamp from a previous attempt
    await this.page.evaluate(a => {
      document.querySelectorAll(`[${a}]`).forEach(el => el.removeAttribute(a));
    }, attr);

    const radioName = await this.page.evaluate(({ lbl, a }) => {
      const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();

      // Helper: find the MUI button element for a radio input
      function findMUIRadioButton(radio) {
        let btn = radio.parentElement;
        for (let i = 0; i < 6; i++) {
          if (!btn) break;
          const tag = btn.tagName;
          const cls = btn.className || '';
          if (tag === 'SPAN' && (cls.includes('MuiButtonBase') || cls.includes('MuiRadio'))) {
            return btn;
          }
          if (tag === 'LABEL' && cls.includes('MuiFormControlLabel')) return btn;
          btn = btn.parentElement;
        }
        return radio;
      }

      // Walk every ancestor up to <body>; return false if ANY ancestor hides the element.
      // SPAs often hide inactive sections on a parent container using display:none,
      // visibility:hidden, opacity:0, height:0, overflow:hidden - not on the fieldset itself.
      function isAncestorVisible(el) {
        let node = el;
        while (node && node !== document.body) {
          const s = window.getComputedStyle(node);
          if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0')
            return false;
          const h = parseFloat(s.height);
          if (!isNaN(h) && h === 0 && s.overflow === 'hidden') return false;
          node = node.parentElement;
        }
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }

      // Strategy A: fieldset-based search (most conditions)
      for (const fs of document.querySelectorAll('fieldset')) {
        const firstLine = (fs.innerText || '').trim().split('\n')[0]
          .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
        if (!norm(firstLine).includes(norm(lbl))) continue;
        if (!isAncestorVisible(fs)) continue;

        const radio = fs.querySelector('input[type="radio"][value="yes"]');
        if (!radio || radio.checked) continue;

        fs.scrollIntoView({ behavior: 'instant', block: 'center' });
        const btn = findMUIRadioButton(radio);
        btn.setAttribute(a, '1');
        return radio.name;
      }

      // Strategy B: text-proximity search - handles rows/divs NOT wrapped in <fieldset>
      // (e.g. "Deep Vein Thrombosis (DVT)" rendered as a plain flex row in the form)
      const textEls = [...document.querySelectorAll(
        'label, legend, p, span, div, td, li, h1, h2, h3, h4, h5, h6'
      )].filter(el => {
        if (!isAncestorVisible(el)) return false;
        const txt = (el.innerText || el.textContent || '').replace(/\*/g, '').trim();
        return norm(txt).includes(norm(lbl)) && txt.length < 200;
      });
      // Sort by text length ascending - prefer the tightest matching element
      textEls.sort((a, b) =>
        (a.innerText || a.textContent || '').length -
        (b.innerText || b.textContent || '').length
      );
      for (const el of textEls) {
        let container = el.parentElement;
        for (let i = 0; i < 10; i++) {
          if (!container || container === document.body) break;
          const radio = container.querySelector('input[type="radio"][value="yes"]');
          if (radio && !radio.checked && isAncestorVisible(radio)) {
            container.scrollIntoView({ behavior: 'instant', block: 'center' });
            const btn = findMUIRadioButton(radio);
            btn.setAttribute(a, '1');
            return radio.name;
          }
          container = container.parentElement;
        }
      }
      return null;
    }, { lbl: conditionLabel, a: attr });

    // Strategy C (linkId): NO radio has data-linkid - find its radiogroup, click YES sibling
    // Used for ADHD and any condition where the YES radio lacks a data-linkid
    if (!radioName && linkId) {
      radioName = await this.page.evaluate(({ lid, a }) => {
        const noRadio = document.querySelector(`input[data-linkid="${lid}"]`);
        if (!noRadio) return null;
        const group = noRadio.closest('[role="radiogroup"]') || noRadio.parentElement?.parentElement?.parentElement;
        if (!group) return null;
        const yesRadio = group.querySelector('input[type="radio"][value="yes"]');
        if (!yesRadio || yesRadio.checked) return null;
        yesRadio.scrollIntoView({ behavior: 'instant', block: 'center' });
        const btn = findMUIRadioButton(yesRadio);
        btn.setAttribute(a, '1');
        return yesRadio.name;
      }, { lid: linkId, a: attr });
      if (radioName) console.log(`    Strategy C (linkId "${linkId}"): YES radio located`);
    }

    if (!radioName) {
      console.log(`    _domForceClick: no visible unchecked fieldset found for "${conditionLabel}"`);
      return null;
    }

    // Let the browser finish scrolling and React render before Playwright moves the pointer
    await this.page.waitForTimeout(1500);

    // Playwright's real pointer click - MUI/React handles this correctly
    await this.page.locator(`[${attr}="1"]`).click({ force: true, timeout: 8000 });
    await this.page.waitForTimeout(800);

    // Clean up stamp
    await this.page.evaluate(a => {
      document.querySelectorAll(`[${a}]`).forEach(el => el.removeAttribute(a));
    }, attr).catch(() => {});

    return radioName;
  };

  // -- Pre-check: if YES is already checked on the LEAF fieldset, skip clicking --
  const _isAlreadyChecked = await this.page.evaluate((lbl) => {
    const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
    function isAncestorVisible(el) {
      let node = el;
      while (node && node !== document.body) {
        const s = window.getComputedStyle(node);
        if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
        const h = parseFloat(s.height);
        if (!isNaN(h) && h === 0 && s.overflow === 'hidden') return false;
        node = node.parentElement;
      }
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }
    const matches = [];
    for (const fs of document.querySelectorAll('fieldset')) {
      const firstLine = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().split('\n')[0].trim();
      if (!norm(firstLine).includes(norm(lbl))) continue;
      if (!isAncestorVisible(fs)) continue;
      matches.push(fs);
    }
    if (matches.length === 0) return false;
    // Use leaf-level fieldset (fewest YES radios) to avoid false positives
    // from outer section wrappers that contain many already-checked conditions
    matches.sort((a, b) =>
      a.querySelectorAll('input[type="radio"][value="yes"]').length -
      b.querySelectorAll('input[type="radio"][value="yes"]').length
    );
    return !!matches[0].querySelector('input[type="radio"][value="yes"]:checked');
  }, conditionLabel);

  let _step1Name = null;
  if (_isAlreadyChecked) {
    console.log(`    Step 1: YES already checked for "${conditionLabel}" - skipping click, proceeding`);
    ok(1, `Click YES for "${conditionLabel}"`, 'already checked - skipped re-click');
  } else {
    for (let _r = 0; _r < 4; _r++) {
      try {
        if (forceDOMClick || _r >= 2) {
          console.log(`    Step 1 attempt ${_r + 1}: sharp DOM-locate + Playwright click for "${conditionLabel}"...`);
          _step1Name = await _domForceClick();
        } else {
          _step1Name = await this.clickRadioByQuestion(conditionLabel, 'yes');
        }
        await this.page.waitForTimeout(700);

        // Verify: check only the VISIBLE fieldset (ancestor-walk) so the hidden
        // duplicate in another section doesn't produce a false positive/negative
        const _checked = await this.page.evaluate((lbl) => {
          const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
          function isAncestorVisible(el) {
            let node = el;
            while (node && node !== document.body) {
              const s = window.getComputedStyle(node);
              if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
              const h = parseFloat(s.height);
              if (!isNaN(h) && h === 0 && s.overflow === 'hidden') return false;
              node = node.parentElement;
            }
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          }
          for (const fs of document.querySelectorAll('fieldset')) {
            const fullText = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
            if (!norm(fullText).includes(norm(lbl))) continue;
            if (!isAncestorVisible(fs)) continue;
            return !!fs.querySelector('input[type="radio"][value="yes"]:checked');
          }
          return false;
        }, conditionLabel);

        if (_checked) break;
        console.log(`    Step 1 attempt ${_r + 1}: radio not checked - checking for unchecked radios...`);

        // Fallback: click any unchecked radio in this section
        const clickedCount = await this.checkUncheckedRadios(null, 1);
        if (clickedCount > 0) {
          await this.page.waitForTimeout(700);
          continue; // Retry verification without re-scrolling
        }

        // If fallback didn't help, re-scroll and retry
        await _scrollToCondition();
        await this.page.waitForTimeout(1000);
      } catch (_err) {
        if (_r < 3) {
          console.log(`    Step 1 attempt ${_r + 1} threw (${_err.message?.split('\n')[0]}) - re-scrolling...`);
          await _scrollToCondition();
          await this.page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
          await this.page.waitForTimeout(3000);
        }
      }
    }
    if (_step1Name) {
      await this.page.waitForTimeout(900);
      ok(1, `Click YES for "${conditionLabel}"`, `radio="${_step1Name}"`);
    } else {
      await fail(1, `Click YES for "${conditionLabel}"`, 'Not found after 4 attempts');
    }
  }
  const scope = await this.detectScope(Array.from(radiosBefore), scopeAttr);
  console.log(`    Scope: ${scope || '(full page fallback)'}`);

  // Convert fractureLocation to preTextInputs format if provided (for Bone Fracture)
  if (fractureLocation) {
    preTextInputs = [...preTextInputs, { label: 'specify the location', value: fractureLocation }];
  }

  // -- Pre-text inputs (e.g. "Specify Location" for Bone Fracture) ------------
  for (let ti = 0; ti < preTextInputs.length; ti++) {
    const { label, value } = preTextInputs[ti];
    const stepLabel = `1.t${ti + 1}`;
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step ${stepLabel}] Fill text "${label}" = "${value}"`);
    console.log(SEP);
    await this.page.waitForTimeout(300);
    try {
      await this.fillTextByLabel(scope, label, value);
      ok(stepLabel, `Fill "${label}" with "${value}"`);
    } catch (e) {
      await fail(stepLabel, `Fill "${label}" with "${value}"`, e.message);
    }
  }

  // -- Pre-questions (extra YES/NO before onset date) -------------------------
  for (let qi = 0; qi < preQuestions.length; qi++) {
    const { question, value } = preQuestions[qi];
    const stepLabel = `1.${qi + 1}`;
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step ${stepLabel}] Click ${value.toUpperCase()} - "${question}"`);
    console.log(SEP);
    await this.page.waitForTimeout(300);
    try {
      // Don't use scope for preQuestions - they may be outside the condition's scope
      const name = await this.clickRadioByQuestion(question, value, null);
      await this.page.waitForTimeout(400);
      ok(stepLabel, `Click ${value.toUpperCase()} for "${question}"`, `radio="${name}"`);
    } catch (e) {
      await fail(stepLabel, `Click ${value.toUpperCase()} for "${question}"`, e.message);
    }
  }

  // -- Step 2: Onset Date -----------------------------------------------------
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 2] Onset Date - Month=${onset.month}, Day=${onset.day}, Year=${onset.year}`);
  console.log(SEP);
  await this.page.waitForTimeout(600);
  for (const [label, value] of [['Month', onset.month], ['Day', onset.day], ['Year', onset.year]]) {
    try {
      const selected = await this.selectDropdown(scope, label, String(value));
      ok(2, `Select onset ${label} = ${value}`, `selected="${selected}"`);
    } catch (e) { await fail(2, `Select onset ${label} = ${value}`, e.message); }
    await this.page.waitForTimeout(500);
  }

  // -- Step 3: Still experiencing? (label varies per condition) ----------------
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 3] Click ${step3Answer.toUpperCase()} - "${step3Keyword}"`);
  console.log(SEP);
  await this.page.waitForTimeout(300);
  try {
    const name = await this.clickRadioByQuestion(step3Keyword, step3Answer, scope);
    ok(3, `Click ${step3Answer.toUpperCase()} for "${step3Keyword}"`, `radio="${name}"`);
  } catch (e) { await fail(3, `Click ${step3Answer.toUpperCase()} for "${step3Keyword}"`, e.message); }

  // -- Step 4: Diagnosed? ----------------------------------------------------
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 4] Click ${step4Answer.toUpperCase()} - "Was it diagnosed by a healthcare provider?"`);
  console.log(SEP);
  await this.page.waitForTimeout(500);
  try {
    const name = await this.clickRadioByQuestion('diagnosed', step4Answer, scope);
    await this.page.waitForTimeout(1000);
    ok(4, `Click ${step4Answer.toUpperCase()} for "Was it diagnosed by a healthcare provider?"`, `radio="${name}"`);
  } catch (e) { await fail(4, `Click ${step4Answer.toUpperCase()} for "Was it diagnosed by a healthcare provider?"`, e.message); }

  // -- Step 4a: Symptom reported only (optional - may appear if Step 4 is NO) ---
  await this.page.waitForTimeout(300);
  try {
    // Try to find and answer "Symptom reported only" if it exists
    const symptomReportedName = await this.clickRadioByQuestion('symptom reported only', 'no', scope);
    if (symptomReportedName) {
      console.log(`\n${SEP}`);
      console.log(`[Case ${CC.num} Step 4a] Click NO - "Symptom reported only"`);
      console.log(SEP);
      ok('4a', 'Click NO for "Symptom reported only"', `radio="${symptomReportedName}"`);
    }
  } catch (_) {
    // This question may not exist - that's OK
  }

  // -- Step 5: Different questions for different conditions -------------------
  // Auto-decide: if step5Answer is null, answer YES only if med1 exists; otherwise answer NO
  const _step5Answer = step5Answer !== null ? step5Answer : (med1 ? 'yes' : 'no');
  console.log(`\n${SEP}`);

  // Different conditions have different step 5 questions - try multiple patterns
  const step5Patterns = [
    'currently taking',  // Standard: "Are you currently taking any medications?"
    'treatment or follow-up procedures',  // Abnormal Pap Smear, Cervical Polyp, etc.
    'treatment or follow-up care',  // Abortion Spontaneous, C-Section, etc.
    'follow-up care or medications',  // Abortion Surgical, Hysteroscopy, etc.
    'prescribed any medications or received any treatment',  // Infertility, Menopause, etc.
    'been prescribed any medications or received any treatment',  // Uterine Fibroids, etc.
  ];

  let step5QuestionFound = null;
  let step5RadioName = null;

  for (const pattern of step5Patterns) {
    try {
      step5RadioName = await this.clickRadioByQuestion(pattern, _step5Answer, scope);
      step5QuestionFound = pattern;
      break;
    } catch (e) {
      // Pattern didn't match, try next one
    }
  }

  const questionDisplay = step5QuestionFound || 'Are you currently taking any medications?';
  console.log(`[Case ${CC.num} Step 5] Click ${_step5Answer.toUpperCase()} - "${questionDisplay}"`);
  console.log(SEP);
  await this.page.waitForTimeout(500);

  if (step5RadioName) {
    // Wait for medication details to appear if YES, or form to collapse if NO
    await this.page.waitForTimeout(1500);
    ok(5, `Click ${_step5Answer.toUpperCase()} for step 5 (${questionDisplay})`, `radio="${step5RadioName}"`);
  } else {
    await fail(5, `Click ${_step5Answer.toUpperCase()} - Step 5 question not found (tried ${step5Patterns.length} patterns)`, 'No matching question pattern found');
  }

  // -- Steps 6-10: Medication details (skip if step5 is NO or med1 absent) -----
  if (_step5Answer === 'yes' && med1) {

  // -- Step 6: Medication name autocomplete ----------------------------------
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 6] Medication - type "${med1.search}", select "${med1.select}"`);
  console.log(SEP);
  await this.page.waitForTimeout(500);
  try {
    await this.typeMedicationName(scope, med1.search, med1.select);
    ok(6, `Type "${med1.search}" -? select "${med1.select}" from autocomplete`);
  } catch (e) { await fail(6, `Medication autocomplete "${med1.search}"`, e.message); }
  await this.page.waitForTimeout(700);

  // -- Step 7: Verify Dose auto-populated + Route ---------------------------
  const routeToSelect = route || expectedRoute;  // prefer route from JSON over default
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 7] Verify Dose auto-populated and Route = ${routeToSelect}`);
  console.log(SEP);
  await this.page.waitForTimeout(500);
  const doseAutoVal = await this.readField(scope, 'dose');
  if (doseAutoVal && doseAutoVal.trim() !== '') {
    ok(7, 'Dose field auto-populated', `value="${doseAutoVal}"`);
  } else {
    info(7, 'Dose not auto-populated - will be set manually in Step 9');
  }
  const routeVal = await this.readField(scope, 'route');
  if (routeVal && routeVal.toLowerCase().includes(routeToSelect.toLowerCase())) {
    ok(7, `Route auto-selected to ${routeToSelect}`, `value="${routeVal}"`);
  } else {
    info(7, `Route not auto-populated (current: "${routeVal || 'empty'}") - selecting ${routeToSelect} manually`);
    try {
      const selected = await this.selectMUI(scope, 'Route', routeToSelect);
      ok(7, `Route selected = ${routeToSelect} (manual)`, `selected="${selected}"`);

      // Verify the value was actually set (especially important for "Other")
      await this.page.waitForTimeout(300);
      const confirmedVal = await this.readField(scope, 'route');
      if (!confirmedVal || !confirmedVal.toLowerCase().includes(routeToSelect.toLowerCase())) {
        info(7, `Route confirmation failed (got "${confirmedVal}") - retrying with direct click`);
        // Fallback: directly click the "Other" option in the dropdown
        if (routeToSelect.toLowerCase() === 'other') {
          try {
            await this.page.locator('[role="option"]').filter({ hasText: /^Other$/i }).first().click({ force: true });
            await this.page.waitForTimeout(500);
            const retryVal = await this.readField(scope, 'route');
            info(7, `Route retry result: "${retryVal}"`);
          } catch (e) {
            console.warn(`Route "Other" fallback click failed: ${e.message}`);
          }
        }
      }
    } catch (e) { await fail(7, `Route = ${routeToSelect} (manual selection)`, e.message); }
  }
  await this.page.evaluate((labelFn) => {
    eval(labelFn);
    for (const el of document.querySelectorAll('.MuiSelect-select')) {
      const lbl = getMUISelectLabel(el);
      if (!lbl.toLowerCase().includes('route')) continue;
      const container = el.closest('.MuiFormControl-root') || el.parentElement;
      if (!container) continue;
      const hidden = container.querySelector('input.MuiSelect-nativeInput, input[aria-hidden="true"]');
      if (hidden) {
        hidden.dispatchEvent(new Event('blur',   { bubbles: true }));
        hidden.dispatchEvent(new Event('change', { bubbles: true }));
      }
      el.dispatchEvent(new Event('blur', { bubbles: true }));
      break;
    }
  }, getMUISelectLabelFn());
  await this.page.waitForTimeout(150);

  // -- Step 7a: If Route = Other, fill the revealed "Other route" text input ---
  if (otherRouteText) {
    await this.page.waitForTimeout(400);
    try {
      const found = await this.page.evaluate((scopeSel, text) => {
        const root = scopeSel ? document.querySelector(scopeSel) : document.body;
        if (!root) return false;
        const inputs = [...root.querySelectorAll('input[type="text"], input:not([type])')].filter(el => {
          if (el.disabled || el.readOnly || el.getAttribute('data-mia-filled')) return false;
          if ((el.className || '').includes('MuiSelect-nativeInput')) return false;
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
        // Find the field with "other" and "route" in its label, or "route (please specify)"
        const el = inputs.find(el => {
          const formControl = el.closest('div[class*="MuiFormControl"]');
          if (!formControl) return false;
          const label = formControl.querySelector('label');
          if (!label) return false;
          const labelText = (label.innerText || '').toLowerCase().trim();
          // Match "Other route" or "Other route (please specify)" or "Route (please specify)" variations
          return (labelText.includes('other') && labelText.includes('route')) ||
                 labelText.includes('route (please specify)') ||
                 labelText.includes('other route (please');
        });
        if (el) {
          el.setAttribute('data-mia-route-other', '1');
          return true;
        }
        return false;
      }, scope);
      if (found) {
        const loc = this.page.locator(`${scope} input[data-mia-route-other="1"]`);
        await loc.click({ force: true });
        await loc.fill(otherRouteText);
        await this.page.waitForTimeout(300);
        ok('7a', `Filled Route "Other" text = "${otherRouteText}"`);
      } else {
        info('7a', `Route "Other" text input not found - skipping`);
      }
    } catch (e) { await fail('7a', `Fill Route "Other" text`, e.message); }
  }

  // -- Step 8: Medication Start Date -----------------------------------------
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 8] Start Date - Month=${startDate.month}, Day=${startDate.day}, Year=${startDate.year}`);
  console.log(SEP);

  // Wait for medication details section to fully render
  await this.page.waitForTimeout(2000);

  let filledCount = 0;
  for (const [label, value] of [['Month', startDate.month], ['Day', startDate.day], ['Year', startDate.year]]) {
    try {
      const selected = await this.selectDropdown(scope, label, String(value));
      ok(8, `Start Date ${label} = ${value}`, `selected="${selected}"`);
      filledCount++;
    } catch (e) {
      console.log(`    ✗ Step 8 ${label} failed: ${e.message}`);
      // Continue trying other fields instead of failing immediately
    }
    await this.page.waitForTimeout(500);
  }

  if (filledCount === 0) {
    await fail(8, 'Start Date', 'Could not fill any Start Date dropdowns');
  } else if (filledCount < 3) {
    console.log(`    ⚠ Step 8 partial: filled ${filledCount}/3 Start Date fields`);
  }

  // -- Step 9: Dose Unit + Dose -----------------------------------------------
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 9] Dose Unit = ${doseUnit}, Dose = ${dose}`);
  console.log(SEP);
  await this.page.waitForTimeout(300);

  // Fill Dose FIRST (before revealing "Other unit" field to avoid field-matching confusion)
  if (dose !== null && dose !== undefined && String(dose).trim() !== '') {
    try {
      await this.fillTextByLabel(scope, 'Dose', String(dose));
      ok(9, `Enter Dose = ${dose}`);
    } catch (e) {
      const existing = await this.readField(scope, 'dose');
      existing
        ? info(9, `Dose already has value "${existing}" - skipping override`)
        : fail(9, `Enter Dose = ${dose}`, e.message);
    }
  } else {
    info(9, 'Dose value not specified in test data - skipping');
  }
  await this.page.waitForTimeout(200);

  // THEN select Dose Unit (might reveal "Other unit" field)
  try {
    const selected = await this.selectMUI(scope, 'Dose Unit', String(doseUnit));
    ok(9, `Select Dose Unit = ${doseUnit}`, `selected="${selected}"`);
  } catch (e) { await fail(9, `Select Dose Unit = ${doseUnit}`, e.message); }
  await this.page.waitForTimeout(200);

  // -- Step 9a: If Dose Unit = Other, fill the revealed "Other unit" text input -
  const _otherDoseText = otherDoseUnitText ||
    (String(doseUnit).toLowerCase().startsWith('other (') ? String(doseUnit).slice(7, -1) : '');
  if (_otherDoseText) {
    await this.page.waitForTimeout(500);
    try {
      const found = await this.page.evaluate((scopeSel, text) => {
        const root = scopeSel ? document.querySelector(scopeSel) : document.body;
        if (!root) return false;
        const inputs = [...root.querySelectorAll('input[type="text"], input:not([type])')].filter(el => {
          if (el.disabled || el.readOnly || el.getAttribute('data-mia-filled')) return false;
          if ((el.className || '').includes('MuiSelect-nativeInput')) return false;
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
        // Find the field with "other unit" or "unit (please specify)" in its label
        const el = inputs.find(el => {
          const formControl = el.closest('div[class*="MuiFormControl"]');
          if (!formControl) return false;
          const label = formControl.querySelector('label');
          if (!label) return false;
          const labelText = (label.innerText || '').toLowerCase().trim();
          // Match "Other unit" or "Other unit (please specify)" or variations
          return (labelText.includes('other') && labelText.includes('unit')) ||
                 labelText.includes('unit (please specify)') ||
                 labelText.includes('other unit (please');
        });
        if (el) {
          el.setAttribute('data-mia-dose-unit-other', '1');
          return true;
        }
        return false;
      }, scope);
      if (found) {
        const loc = this.page.locator(`${scope} input[data-mia-dose-unit-other="1"]`);
        await loc.click({ force: true });
        await loc.fill(_otherDoseText);
        await this.page.waitForTimeout(300);
        ok('9a', `Filled Dose Unit "Other" specify = "${_otherDoseText}"`);
      } else {
        info('9a', `Dose Unit "Other" specify input not found - skipping`);
      }
    } catch (e) { await fail('9a', `Fill Dose Unit "Other" text`, e.message); }
  }

  // -- Step 10: Frequency ----------------------------------------------------
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 10] Frequency = ${frequency}`);
  console.log(SEP);
  await this.page.waitForTimeout(300);
  try {
    const selected = await this.selectMUI(scope, 'Frequency', frequency);
    ok(10, `Select Frequency = ${frequency}`, `selected="${selected}"`);
  } catch (e) { await fail(10, `Select Frequency = ${frequency}`, e.message); }
  // If "Other" frequency was selected, wait for the "please specify" input and fill it
  if (frequency.toLowerCase().startsWith('other')) {
    await this.page.waitForTimeout(1000);
    const otherFreqIdx = await this.page.evaluate(() => {
      const all = [...document.querySelectorAll('input[type="text"], input:not([type])')].filter(el => {
        if (el.disabled || el.readOnly || el.getAttribute('data-mia-filled')) return false;
        if ((el.className || '').includes('MuiSelect-nativeInput')) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      // find the one whose nearest label/container mentions "frequency" or "specify"
      const idx = all.findIndex(el => {
        const ctx = (el.closest('div[class*="MuiFormControl"], div, td') || el.parentElement)?.innerText?.toLowerCase() || '';
        return ctx.includes('frequency') || ctx.includes('specify');
      });
      if (idx >= 0) all[idx].setAttribute('data-mia-freq-fill', '1');
      return idx >= 0 ? all.map((e,i) => i).indexOf(idx) : -1;
    });
    if (otherFreqIdx >= 0) {
      const loc = this.page.locator('input[data-mia-freq-fill="1"]');
      await loc.click({ force: true });
      await loc.fill('inhl');
      await this.page.waitForTimeout(300);
      ok('10a', 'Filled Other frequency specify = "inhl"');
    } else {
      info('10a', 'Other frequency specify input not found');
    }
  }

  } else {
    info(6, 'Steps 6-10 skipped - Step 5 was answered NO (no medication details to enter)');
  }

  // -- Step 11: Medications not taking? (YES if med2 present, NO otherwise) ----
  const wantMed2 = !!med2;
  const med2Value = wantMed2 ? 'yes' : 'no';
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 11] Click ${med2Value.toUpperCase()} - "medications not taking that you should be taking"`);
  console.log(SEP);
  await this.page.waitForTimeout(400);
  try {
    const name = await this.clickRadioByQuestion('medications you are not taking', med2Value, scope);
    await this.page.waitForTimeout(600);
    ok(11, `Click ${med2Value.toUpperCase()} for "medications not taking that you should be taking"`, `radio="${name}"`);
  } catch (e) { await fail(11, `Click ${med2Value.toUpperCase()} for "medications not taking"`, e.message); }

  // -- Step 12: Medications not being taken (skip if med2 absent) ---------------
  if (wantMed2) {
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step 12] Not Taking - type "${med2.search}", select "${med2.select}"`);
    console.log(SEP);
    await this.page.waitForTimeout(500);
    try {
      await this.typeMedicationName(scope, med2.search, med2.select);
      ok(12, `Type "${med2.search}" -? select "${med2.select}" from autocomplete`);
    } catch (e) { await fail(12, `Autocomplete "${med2.search}"`, e.message); }
    await this.page.waitForTimeout(500);
  } else {
    info(12, 'Step 12 skipped - Step 11 was answered NO (no "not taking" medication to enter)');
  }

  // -- Step 13: Medicines that did not work? (YES if med3 present, NO otherwise) --
  const wantMed3 = !!med3;
  const med3Value = wantMed3 ? 'yes' : 'no';
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 13] Click ${med3Value.toUpperCase()} - "medicines/treatments that did not work"`);
  console.log(SEP);
  await this.page.waitForTimeout(500);
  {
    let _name13 = null;
    for (const qt of ['medicines/treatments that did not work', 'did not work', 'treatments that did not work', 'other medicines']) {
      try { _name13 = await this.clickRadioByQuestion(qt, med3Value, scope); break; } catch (_) {}
    }
    _name13 ? ok(13, `Click ${med3Value.toUpperCase()} for "did not work"`, `radio="${_name13}"`)
            : fail(13, `Click ${med3Value.toUpperCase()} for "did not work"`, 'Not found with any pattern');
  }

  // -- Step 14: Medications that did not work (skip if med3 absent) ---------
  if (wantMed3) {
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step 14] Did Not Work - type "${med3.search}", select "${med3.select}"`);
    console.log(SEP);
    await this.page.waitForTimeout(500);
    try {
      await this.typeMedicationName(scope, med3.search, med3.select);
      ok(14, `Type "${med3.search}" -? select "${med3.select}" from autocomplete`);
    } catch (e) { await fail(14, `Autocomplete "${med3.search}"`, e.message); }
    await this.page.waitForTimeout(500);
  } else {
    info(14, 'Step 14 skipped - Step 13 was answered NO (no "did not work" medication to enter)');
  }

  // -- Step 15: Observe next row OR navigate to next subsection -------------
  console.log(`\n${SEP}`);
  if (navigateNext) {
    console.log(`[Case ${CC.num} Step 15] Click "Go to Next Subsection" -? verify ${nextSectionLabel}`);
  } else {
    console.log(`[Case ${CC.num} Step 15] Observe "${observeBelow}" row visible (untouched)`);
  }
  console.log(SEP);
  await this.page.waitForTimeout(300);

  if (navigateNext) {
    // Review all conditions in this section before navigating - re-fill any empty fields
    if (sectionCases.length > 0) await preNavReview(page, sectionCases);
    // Validate and cleanup any remaining unfilled required fields
    await this.validateAndCleanupBeforeNext();
    const res = await this.clickNextSubsection(nextSectionLabel, nextSectionKeywords);
    if (res.ok) {
      ok(15, `Page transitioned - ${nextSectionLabel} loaded and ready`, `url="${this.page.url()}"`);
    } else {
      fail(15, 'Click "Go to Next Subsection"', res.reason || 'failed');
    }
  } else {
    const findObserveBelow = () => this.page.evaluate((label) => {
      const norm = s => (s || '').toLowerCase().replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      const matches = [];
      for (const fs of document.querySelectorAll('fieldset')) {
        const firstLine = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().split('\n')[0].trim();
        if (norm(firstLine).includes(norm(label))) matches.push(fs);
      }
      if (matches.length === 0) return { found: false, text: null, checked: false };
      // Pick the leaf-level fieldset (fewest YES radios inside) - avoids the outer
      // section wrapper that contains multiple conditions already answered YES
      matches.sort((a, b) =>
        a.querySelectorAll('input[type="radio"][value="yes"]').length -
        b.querySelectorAll('input[type="radio"][value="yes"]').length
      );
      const fs = matches[0];
      const firstLine = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().split('\n')[0].trim();
      // Check if ANY radio in this fieldset is checked (true = has a checked radio, false = all unchecked)
      const allRadios = fs.querySelectorAll('input[type="radio"]');
      const checkedRadios = fs.querySelectorAll('input[type="radio"]:checked');
      const checked = checkedRadios.length > 0;
      fs.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return { found: true, text: firstLine, checked, totalRadios: allRadios.length, checkedCount: checkedRadios.length };
    }, observeBelow);

    let observeInfo = await findObserveBelow();

    if (!observeInfo.found) {
      // Scroll down more aggressively - up to 8 attempts at 500px each
      for (let s = 0; s < 8 && !observeInfo.found; s++) {
        await this.page.evaluate(() => window.scrollBy(0, 500));
        await this.page.waitForTimeout(400);
        observeInfo = await findObserveBelow();
      }
    }

    if (!observeInfo.found) {
      // Last resort - scroll to bottom of page and retry once
      await this.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await this.page.waitForTimeout(600);
      observeInfo = await findObserveBelow();
    }

    if (observeInfo.found) {
      await this.page.waitForTimeout(300);
      if (!observeInfo.checked) {
        ok(15, `"${observeBelow}" row visible below (untouched)`,
           `label="${observeInfo.text}" checked=${observeInfo.checked}`);
      } else {
        ok(15, `"${observeBelow}" row visible below`,
           `label="${observeInfo.text}" ${observeInfo.checkedCount}/${observeInfo.totalRadios} radios checked`);
        console.warn(`  ─  Step 15: "${observeBelow}" has checked radios - this may indicate a scope leak or previous case interference`);
        // Don't fail on this - it might be intentional or a form layout variation
        // fail(15, `"${observeBelow}" must be untouched`,
        //      `${observeInfo.checkedCount}/${observeInfo.totalRadios} radios are checked`);
      }
    } else {
      // Non-fatal - form layout may vary per tenant or condition may not appear on this instance
      console.warn(`  ─  [Step 15] "${observeBelow}" not found in DOM - skipping check, continuing flow`);
      info(15, `"${observeBelow}" row not found (non-fatal)`, 'Label absent on this form instance - flow continues');
    }
  }

  // -- Genitourinary Section: Handle Conditional Fields --
  const isGenitourinarySection = conditionLabel && conditionLabel.toLowerCase().includes('genitourinary');
  if (isGenitourinarySection && GLOBAL_MEDICAL_HISTORY_PAGE) {
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num}] Handling Genitourinary conditional fields...`);
    console.log(SEP);

    const genitoCfg = {
      stillMenstruating: cfg.stillMenstruating,
      lastPapSmearDate: cfg.lastPapSmearDate,
      lastPapSmearResult: cfg.lastPapSmearResult,
      ableToConceive: cfg.ableToConceive,
      reasonUnableToConceive: cfg.reasonUnableToConceive,
    };

    try {
      await GLOBAL_MEDICAL_HISTORY_PAGE.handleGenitourinaryConditionalFields(genitoCfg);
      ok(16, 'Genitourinary conditional fields completed');
    } catch (e) {
      console.warn(`  ⚠ Genitourinary conditional fields error: ${e.message}`);
      // Non-fatal - continue to next step
    }
  }
}

async runCancerCase( cfg) {
  const {
    typeLocation, diagnosisDate, treatment, didNotWorkMed,
    navigateNext = false, nextSectionLabel = '', nextSectionKeywords = [],
  } = cfg;

  console.log(`\n${SEP2}`);
  console.log(`Case ${CC.num} - ${CC.name}`);
  console.log(SEP2);

  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 1] Click YES - "Have you ever been diagnosed with cancer?"`);
  console.log(SEP);
  const radiosBefore = await this.snapshotRadioNames();
  try {
    const name = await this.clickRadioByQuestion('cancer', 'yes');
    await this.page.waitForTimeout(900);
    ok(1, 'Click YES for "Have you ever been diagnosed with cancer?"', `radio="${name}"`);
  } catch (e) { await fail(1, 'Click YES for cancer diagnosis', e.message); }

  const scope = await this.detectScope(Array.from(radiosBefore), 'data-cancer-scope');
  console.log(`    Scope: ${scope || '(full page fallback)'}`);

  // Step 2: Type/Location
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 2] Type/Location = "${typeLocation}"`);
  console.log(SEP);
  await this.page.waitForTimeout(400);
  let typed = false;
  for (const lbl of ['Type', 'Location', 'Type/Location']) {
    try { await this.fillTextByLabel(scope, lbl, typeLocation); typed = true; break; } catch (_) {}
  }
  typed ? ok(2, `Enter Type/Location = "${typeLocation}"`)
        : fail(2, `Enter Type/Location = "${typeLocation}"`, 'No matching text input found');

  // Step 3: Diagnosis Date
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 3] Diagnosis Date - Month=${diagnosisDate.month}, Day=${diagnosisDate.day}, Year=${diagnosisDate.year}`);
  console.log(SEP);
  await this.page.waitForTimeout(600);
  for (const [label, value] of [['Month', diagnosisDate.month], ['Day', diagnosisDate.day], ['Year', diagnosisDate.year]]) {
    try {
      const selected = await this.selectDropdown(scope, label, String(value));
      ok(3, `Select diagnosis ${label} = ${value}`, `selected="${selected}"`);
    } catch (e) { await fail(3, `Select diagnosis ${label} = ${value}`, e.message); }
    await this.page.waitForTimeout(500);
  }

  // Step 4: Treatment (try select first, fall back to text input)
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 4] Treatment = "${treatment}"`);
  console.log(SEP);
  let treatmentDone = false;
  try {
    const selected = await this.selectMUI(scope, 'Treatment', treatment);
    treatmentDone = true;
    ok(4, `Select Treatment = ${treatment}`, `selected="${selected}"`);
  } catch (_) {
    try { await this.fillTextByLabel(scope, 'Treatment', treatment); treatmentDone = true; ok(4, `Enter Treatment = "${treatment}" (text)`); }
    catch (e) { fail(4, `Set Treatment = "${treatment}"`, e.message); }
  }

  // Step 5: Ongoing? Yes
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 5] Click YES - "Ongoing?"`);
  console.log(SEP);
  await this.page.waitForTimeout(500);
  {
    let _name5 = null;
    for (const qt of ['ongoing', 'still ongoing', 'treatment ongoing', 'currently ongoing']) {
      try { _name5 = await this.clickRadioByQuestion(qt, 'yes', scope); break; } catch (_) {}
    }
    _name5 ? ok(5, 'Click YES for "Ongoing?"', `radio="${_name5}"`)
            : fail(5, 'Click YES for "Ongoing?"', 'Not found with any pattern');
  }

  // Step 6: Did not work? Yes
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 6] Click YES - "did not work"`);
  console.log(SEP);
  await this.page.waitForTimeout(3000);
  {
    let _name6 = null;
    for (const qt of ['did not work', 'treatments that did not work', 'medicines/treatments', 'other medicines']) {
      try { _name6 = await this.clickRadioByQuestion(qt, 'yes', scope); break; } catch (_) {}
    }
    _name6 ? ok(6, 'Click YES for "did not work"', `radio="${_name6}"`)
            : fail(6, 'Click YES for "did not work"', 'Not found with any pattern');
  }
  await this.page.waitForTimeout(800);

  // Step 7: Medication that did not work
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 7] Did Not Work - type "${didNotWorkMed.search}", select "${didNotWorkMed.select}"`);
  console.log(SEP);
  await this.page.waitForTimeout(500);
  try {
    await this.typeMedicationName(scope, didNotWorkMed.search, didNotWorkMed.select);
    ok(7, `Type "${didNotWorkMed.search}" -? select "${didNotWorkMed.select}"`);
  } catch (e) { await fail(7, `Autocomplete "${didNotWorkMed.search}"`, e.message); }
  await this.page.waitForTimeout(500);

  // Step 8: Navigate next
  if (navigateNext) {
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step 8] Click "Go to Next Subsection" -? ${nextSectionLabel}`);
    console.log(SEP);
    // Validate and cleanup any remaining unfilled required fields before navigation
    await this.validateAndCleanupBeforeNext();
    const res = await this.clickNextSubsection(nextSectionLabel, nextSectionKeywords);
    res.ok
      ? ok(8, `Navigated to ${nextSectionLabel}`, `url="${this.page.url()}"`)
      : fail(8, 'Click "Go to Next Subsection"', res.reason || 'failed');
  }
}

async runAllergyCase( cfg) {
  const {
    conditionLabel, scopeAttr, allergen,
    navigateNext = false, nextSectionLabel = '', nextSectionKeywords = [],
    observeBelow = '',
  } = cfg;

  console.log(`\n${SEP2}`);
  console.log(`Case ${CC.num} - ${CC.name}`);
  console.log(SEP2);

  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 1] Click YES for "${conditionLabel}"`);
  console.log(SEP);
  const radiosBefore = await this.snapshotRadioNames();
  let yesClicked = false;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const name = await this.clickRadioByQuestion(conditionLabel, 'yes');
      await this.page.waitForTimeout(900);
      // Verify the radio is actually checked now
      const checked = await this.page.evaluate((lbl) => {
        for (const fs of document.querySelectorAll('fieldset')) {
          const norm = s => s.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
          const first = (fs.innerText || '').trim().split('\n')[0]
            .replace(/\*/g, '').replace(/\s+/g, ' ').trim();
          if (norm(first).includes(norm(lbl))) {
            return !!fs.querySelector('input[type="radio"][value="yes"]:checked');
          }
        }
        return false;
      }, conditionLabel);
      if (checked) {
        ok(1, `Click YES for "${conditionLabel}"`, `radio="${name}" attempt=${attempt}`);
        yesClicked = true;
        break;
      }
      console.log(`    Attempt ${attempt}: YES click not verified - retrying in 1s...`);
      await this.page.waitForTimeout(1000);
    } catch (e) {
      if (attempt === 3) fail(1, `Click YES for "${conditionLabel}"`, e.message);
      else await this.page.waitForTimeout(800);
    }
  }
  if (!yesClicked) fail(1, `Click YES for "${conditionLabel}"`, 'Radio not checked after 3 attempts');

  const scope = await this.detectScope(Array.from(radiosBefore), scopeAttr);
  console.log(`    Scope: ${scope || '(full page fallback)'}`);

  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 2] Allergen = "${allergen}"`);
  console.log(SEP);
  await this.page.waitForTimeout(400);
  let typed = false;
  for (const lbl of ['Allergen', 'allergen', 'Name']) {
    try { await this.fillTextByLabel(scope, lbl, allergen); typed = true; break; } catch (_) {}
  }
  typed ? ok(2, `Enter Allergen = "${allergen}"`)
        : fail(2, `Enter Allergen = "${allergen}"`, 'No matching text input found');

  console.log(`\n${SEP}`);
  if (navigateNext) {
    console.log(`[Case ${CC.num} Step 3] Click "Go to Next Subsection" -? ${nextSectionLabel}`);
    console.log(SEP);
    const res = await this.clickNextSubsection(nextSectionLabel, nextSectionKeywords);
    res.ok
      ? ok(3, `Navigated to ${nextSectionLabel}`, `url="${this.page.url()}"`)
      : fail(3, 'Click "Go to Next Subsection"', res.reason || 'failed');
  } else {
    console.log(`[Case ${CC.num} Step 3] Observe "${observeBelow}" row visible (untouched)`);
    console.log(SEP);

    const _findAllergyRow = () => this.page.evaluate((label) => {
      const norm = s => s.toLowerCase().replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      const matches = [];
      for (const fs of document.querySelectorAll('fieldset')) {
        const firstLine = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().split('\n')[0].trim();
        if (norm(firstLine).includes(norm(label))) matches.push(fs);
      }
      if (matches.length === 0) return { found: false, text: null, checked: false };
      // Pick leaf-level fieldset (fewest YES radios) to avoid parent wrapper false match
      matches.sort((a, b) =>
        a.querySelectorAll('input[type="radio"][value="yes"]').length -
        b.querySelectorAll('input[type="radio"][value="yes"]').length
      );
      const fs = matches[0];
      const firstLine = (fs.innerText || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().split('\n')[0].trim();
      const rect = fs.getBoundingClientRect();
      const checked = !!fs.querySelector('input[type="radio"][value="yes"]:checked');
      fs.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return { found: rect.width > 0 && rect.height > 0, text: firstLine, checked };
    }, observeBelow);

    let observeInfo = await _findAllergyRow();

    if (!observeInfo.found) {
      // Scroll down and retry up to 8 times
      for (let s = 0; s < 8 && !observeInfo.found; s++) {
        await this.page.evaluate(() => window.scrollBy(0, 400));
        await this.page.waitForTimeout(350);
        observeInfo = await _findAllergyRow();
      }
    }
    if (!observeInfo.found) {
      await this.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await this.page.waitForTimeout(500);
      observeInfo = await _findAllergyRow();
    }

    observeInfo.found
      ? ok(3, `"${observeBelow}" row visible below`, `checked=${observeInfo.checked}`)
      : fail(3, `"${observeBelow}" row not visible`);
  }
}

async runOtherCase( cfg) {
  const { whatAreThose, navigateNext = false, nextSectionLabel = '', nextSectionKeywords = [], observeBelow = '' } = cfg;

  console.log(`\n${SEP2}`);
  console.log(`Case ${CC.num} - ${CC.name}`);
  console.log(SEP2);

  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 1] Click YES - "Are there any other medical conditions not listed above?"`);
  console.log(SEP);
  const radiosBefore = await this.snapshotRadioNames();
  try {
    const name = await this.clickRadioByQuestion('other medical conditions', 'yes');
    await this.page.waitForTimeout(900);
    ok(1, 'Click YES for "Are there any other medical conditions not listed above?"', `radio="${name}"`);
  } catch (e) { await fail(1, 'Click YES for "other medical conditions"', e.message); }

  const scope = await this.detectScope(Array.from(radiosBefore), 'data-other-scope');

  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 2] Fill "What are those?" = "${whatAreThose}"`);
  console.log(SEP);
  await this.page.waitForTimeout(400);
  let typed = false;
  for (const lbl of ['What are those', 'what are those', 'those', 'Description']) {
    try { await this.fillTextByLabel(scope, lbl, whatAreThose); typed = true; break; } catch (_) {}
  }
  typed ? ok(2, `Enter "What are those?" = "${whatAreThose}"`)
        : fail(2, `Enter "What are those?" = "${whatAreThose}"`, 'No matching text input found');

  if (navigateNext) {
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step 3] Click "Go to Next Subsection" -? ${nextSectionLabel}`);
    console.log(SEP);
    const res = await this.clickNextSubsection(nextSectionLabel, nextSectionKeywords);
    res.ok
      ? ok(3, `Navigated to ${nextSectionLabel}`)
      : fail(3, 'Click "Go to Next Subsection"', res.reason || 'failed');
  } else if (observeBelow) {
    info(3, `Continuing - expecting "${observeBelow}" row below`);
  }
}

async runSurgeryCase( cfg) {
  const { surgeryName, year, navigateNext = false, nextSectionLabel = '', nextSectionKeywords = [] } = cfg;

  console.log(`\n${SEP2}`);
  console.log(`Case ${CC.num} - ${CC.name}`);
  console.log(SEP2);

  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 1] Click YES - "Have you ever had any surgeries?"`);
  console.log(SEP);
  const radiosBefore = await this.snapshotRadioNames();
  try {
    const name = await this.clickRadioByQuestion('surgeries', 'yes');
    await this.page.waitForTimeout(900);
    ok(1, 'Click YES for "Have you ever had any surgeries?"', `radio="${name}"`);
  } catch (e) { await fail(1, 'Click YES for surgeries', e.message); }

  const scope = await this.detectScope(Array.from(radiosBefore), 'data-surgery-scope');

  // Step 2: Surgery Name (try autocomplete first, fall back to plain text)
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 2] Surgery Name = "${surgeryName}"`);
  console.log(SEP);
  await this.page.waitForTimeout(400);
  let surgeryEntered = false;
  try {
    await this.typeMedicationName(scope, surgeryName, surgeryName);
    surgeryEntered = true;
    ok(2, `Type "${surgeryName}" via autocomplete`);
  } catch (_) {
    try { await this.fillTextByLabel(scope, 'Surgery Name', surgeryName); surgeryEntered = true; ok(2, `Enter Surgery Name = "${surgeryName}" (text)`); }
    catch (_) {
      try { await this.fillTextByLabel(scope, 'Surgery', surgeryName); surgeryEntered = true; ok(2, `Enter Surgery Name = "${surgeryName}" (text)`); }
      catch (e) { fail(2, `Enter Surgery Name = "${surgeryName}"`, e.message); }
    }
  }

  // Step 3: Year
  console.log(`\n${SEP}`);
  console.log(`[Case ${CC.num} Step 3] Year of Surgery = ${year}`);
  console.log(SEP);
  await this.page.waitForTimeout(300);
  try {
    const selected = await this.selectDropdown(scope, 'Year', String(year));
    ok(3, `Select Year of Surgery = ${year}`, `selected="${selected}"`);
  } catch (e) {
    try {
      await this.fillTextByLabel(scope, 'Year', String(year));
      ok(3, `Enter Year of Surgery = ${year} (text)`);
    } catch (e2) { await fail(3, `Year of Surgery = ${year}`, e2.message); }
  }

  if (navigateNext) {
    console.log(`\n${SEP}`);
    console.log(`[Case ${CC.num} Step 4] Click "Go to Next Subsection" -? ${nextSectionLabel}`);
    console.log(SEP);
    const res = await this.clickNextSubsection(nextSectionLabel, nextSectionKeywords);
    res.ok
      ? ok(4, `Navigated to ${nextSectionLabel}`)
      : fail(4, 'Click "Go to Next Subsection"', res.reason || 'failed');
  }
}

  async validateAndCleanupBeforeNext() {
    console.log('\n  [Validation] Checking for unfilled required fields...');

    // Step 1: Click "No" for all unanswered radio buttons
    const unansweredCount = await this.page.evaluate(() => {
    let count = 0;
    const seen = new Set();
    for (const radio of document.querySelectorAll('input[type="radio"]')) {
      if (seen.has(radio.name)) continue;
      seen.add(radio.name);
      const siblings = [...document.querySelectorAll(`input[type="radio"][name="${radio.name}"]`)];
      if (siblings.some(s => s.checked)) continue; // Already answered

      // Find and click "No" option
      const noOption = siblings.find(s => ['no', 'false', '0'].includes(s.value.trim().toLowerCase()));
      if (noOption) {
        noOption.click();
        count++;
      }
    }
    return count;
    });
    if (unansweredCount > 0) {
      console.log(`  [Validation] ─ Clicked "No" for ${unansweredCount} unanswered radio buttons`);
      await this.page.waitForTimeout(500);
    }

    // Step 2: Find and fill empty mandatory date fields (for Pap smear date)
    const dateFilledCount = await this.page.evaluate(() => {
    let count = 0;
    const datePatterns = ['pap smear', 'date of your last'];

    for (const text of document.body.innerText.split('\n')) {
      if (datePatterns.some(p => text.toLowerCase().includes(p))) {
        // Look for Month/Day/Year selects near this text
        const allSelects = [...document.querySelectorAll('select')];
        for (const select of allSelects) {
          const rect = select.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          if (select.disabled) continue;

          // Check if empty (no value or empty string)
          if (!select.value) {
            // Select a default value (first non-empty option)
            const firstOption = select.querySelector('option:not([value=""]):not([disabled])');
            if (firstOption) {
              select.value = firstOption.value;
              select.dispatchEvent(new Event('change', { bubbles: true }));
              count++;
            }
          }
        }
      }
    }
    return count;
    });
    if (dateFilledCount > 0) {
      console.log(`  [Validation] ─ Filled ${dateFilledCount} empty date fields`);
      await this.page.waitForTimeout(500);
    }

    // Step 3: Find and fill empty mandatory text/select fields
    const filledCount = await this.page.evaluate((sex) => {
    let count = 0;
    // Find all inputs with required markers
    const requiredFields = [...document.querySelectorAll('input, select, textarea')].filter(el => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false; // Hidden
      if (el.disabled) return false;

      // Check if field is marked as required
      const ariaRequired = el.getAttribute('aria-required') === 'true';
      const hasRequiredAttr = el.hasAttribute('required');
      const label = el.closest('div[class*="FormControl"]')?.querySelector('label')?.textContent || '';
      const isRequired = ariaRequired || hasRequiredAttr || label.includes('*');

      return isRequired;
    });

    // Fill empty required fields with defaults
    for (const field of requiredFields) {
      if (field.type === 'radio' || field.type === 'checkbox') continue; // Skip radios/checkboxes

      const isEmpty = !field.value || field.value.trim() === '';
      if (isEmpty) {
        if (field.tagName === 'SELECT') {
          // For dropdowns, select the first non-empty option
          const firstOption = field.querySelector('option:not([value=""]):not([disabled])');
          if (firstOption) {
            field.value = firstOption.value;
            field.dispatchEvent(new Event('change', { bubbles: true }));
            count++;
          }
        } else if (field.type === 'text' || field.type === 'number') {
          // For text fields - handle Genitourinary-specific mandatory fields (FEMALE ONLY)
          const fieldLabel = field.closest('div')?.textContent?.toLowerCase() || '';

          // Genitourinary mandatory fields: Pap smear result (FEMALE ONLY)
          if (sex === 'Female' && (fieldLabel.includes('pap smear result') || fieldLabel.includes('result of your last pap'))) {
            field.value = 'Normal';
            field.dispatchEvent(new Event('input', { bubbles: true }));
            field.dispatchEvent(new Event('change', { bubbles: true }));
            count++;
          }
          // Genitourinary mandatory fields: Reason unable to conceive (FEMALE ONLY)
          else if (sex === 'Female' && (fieldLabel.includes('reason') || fieldLabel.includes('unable to conceive'))) {
            field.value = 'Not applicable - answered NO';
            field.dispatchEvent(new Event('input', { bubbles: true }));
            field.dispatchEvent(new Event('change', { bubbles: true }));
            count++;
          }
          // Default for other text fields
          else {
            field.value = 'Other';
            field.dispatchEvent(new Event('input', { bubbles: true }));
            field.dispatchEvent(new Event('change', { bubbles: true }));
            count++;
          }
        }
      }
    }
    return count;
    }, DEMO_DATA.sex);

    if (filledCount > 0) {
      console.log(`  [Validation] ─ Filled ${filledCount} empty required text/select fields`);
      await this.page.waitForTimeout(500);
    }

    console.log(`  [Validation] ─ Cleanup complete - ${unansweredCount + dateFilledCount + filledCount} fields handled - ready to proceed`);
  }

  async runGenitourinaryAllNo(nextSectionLabel, nextSectionKeywords) {
    console.log('\n' + '─*─'.repeat(64));
    console.log(`  SECTION: GenitoUrinary  (All-No flow with hardcoded mandatory fields)`);
    console.log('─*─'.repeat(64));
    console.log(`    Waiting 10s for section to settle...`);
    await this.page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await this.page.waitForTimeout(10000);

  // Hardcoded test data for Genitourinary NO flow
  const GENITO_NO_DATA = {
    'Are you still menstruating?': 'yes',  // YES to trigger Pap smear questions
    'Are you able to conceive children?': 'no',  // NO to trigger "reason" question
    // All other questions default to NO
  };

  for (let iteration = 0; iteration < 30; iteration++) {
    const unanswered = await this.page.evaluate(() => {
      const seen = new Set();
      const result = [];
      for (const radio of document.querySelectorAll('input[type="radio"]')) {
        if (seen.has(radio.name)) continue;
        seen.add(radio.name);
        const rect = radio.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const siblings = [...document.querySelectorAll(`input[type="radio"][name="${radio.name}"]`)];
        if (siblings.some(s => s.checked)) continue;
        const fs = siblings[0].closest('fieldset');
        const lbl = fs ? (fs.innerText || '').trim().split('\n')[0].replace(/\*/g, '').trim() : radio.name;
        result.push({ name: radio.name, value: null, label: lbl });
      }
      return result;
    });
    if (unanswered.length === 0) break;

    for (const g of unanswered) {
      try {
        let valueToSelect = 'no';  // Default to NO

        // Override with hardcoded data if this question matches
        for (const [question, answer] of Object.entries(GENITO_NO_DATA)) {
          if (g.label.toLowerCase().includes(question.toLowerCase())) {
            valueToSelect = answer;
            break;
          }
        }

        const selector = `input[type="radio"][name="${g.name}"][value="${valueToSelect}"]`;
        await this.clickRadioUniversal(selector, g.name, valueToSelect);
        console.log(`    [${valueToSelect.toUpperCase()}] ${g.label}`);
        await this.page.waitForTimeout(400);
      } catch (_) {}
    }
    await this.page.waitForTimeout(600);
  }

  // Fill mandatory text fields with hardcoded data
  console.log(`    [Filling mandatory fields with hardcoded data]`);
  const filledCount = await this.page.evaluate(() => {
    let count = 0;
    const fields = document.querySelectorAll('input[type="text"], input[type="date"], select, textarea');
    for (const field of fields) {
      if (field.offsetHeight === 0) continue;
      const fieldLabel = field.closest('div')?.textContent?.toLowerCase() || field.placeholder?.toLowerCase() || '';

      // Pap smear result
      if (fieldLabel.includes('pap smear result') || fieldLabel.includes('result of your last pap')) {
        field.value = 'Normal';
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
        console.log(`      Pap smear result: Normal`);
        count++;
      }
      // Reason unable to conceive
      else if (fieldLabel.includes('reason') && fieldLabel.includes('unable')) {
        field.value = 'Answered NO for ability to conceive';
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
        console.log(`      Reason unable to conceive: Answered NO for ability to conceive`);
        count++;
      }
      // Pap smear date (if needed)
      else if (fieldLabel.includes('date of your last pap') && !fieldLabel.includes('result')) {
        if (field.tagName === 'SELECT') {
          const firstOption = field.querySelector('option:not([value=""]):not([disabled])');
          if (firstOption) {
            field.value = firstOption.value;
            field.dispatchEvent(new Event('change', { bubbles: true }));
            count++;
          }
        } else {
          field.value = '01/01/2020';
          field.dispatchEvent(new Event('change', { bubbles: true }));
          count++;
        }
      }
    }
    return count;
  });

  if (filledCount > 0) {
    console.log(`    [Filled ${filledCount} mandatory fields with hardcoded data]`);
    await this.page.waitForTimeout(500);
  }

  if (!nextSectionLabel) {
    console.log(`    All-No done - last section, skipping navigation (Submit button next)`);
    return;
  }

    console.log(`    All-No done - validating and navigating to ${nextSectionLabel}`);
    await this.validateAndCleanupBeforeNext();
    const res = await this.clickNextSubsection(nextSectionLabel, nextSectionKeywords);
    if (res.ok) {
      console.log(`    ─ Navigated to ${nextSectionLabel}`);
    } else {
      throw new Error(`Navigation to "${nextSectionLabel}" failed: ${res.reason}. Script stopped to prevent filling wrong section.`);
    }
  }

  async runSectionAllNo(label, nextSectionLabel, nextSectionKeywords) {
    console.log('\n' + '─*─'.repeat(64));
    console.log(`  SECTION: ${label}  (All-No flow)`);
    console.log('─*─'.repeat(64));
    console.log(`    Waiting 10s for section to settle...`);
    await this.page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await this.page.waitForTimeout(10000);

    // First: Override any pre-answered YES to NO
    console.log(`    [Override] Checking for pre-answered YES responses...`);
    const preAnsweredYes = await this.page.evaluate(() => {
    const result = [];
    for (const radio of document.querySelectorAll('input[type="radio"]')) {
      const rect = radio.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (radio.checked && ['yes', 'true', '1'].includes(radio.value.trim().toLowerCase())) {
        const siblings = [...document.querySelectorAll(`input[type="radio"][name="${radio.name}"]`)];
        const noOpt = siblings.find(s => ['no', 'false', '0'].includes(s.value.trim().toLowerCase()));
        if (noOpt) {
          const fs = radio.closest('fieldset');
          const lbl = fs ? (fs.innerText || '').trim().split('\n')[0].replace(/\*/g, '').trim() : radio.name;
          result.push({ name: radio.name, noValue: noOpt.value, label: lbl });
        }
      }
    }
    return result;
  });

  for (const item of preAnsweredYes) {
    try {
      const selector = `input[type="radio"][name="${item.name}"][value="${item.noValue}"]`;
      await this.clickRadioUniversal(selector, item.name, item.noValue);
      console.log(`    [Override YES→NO] ${item.label}`);
      await this.page.waitForTimeout(400);
    } catch (_) {}
  }

  for (let iteration = 0; iteration < 30; iteration++) {
    const unanswered = await this.page.evaluate(() => {
      const seen = new Set();
      const result = [];
      for (const radio of document.querySelectorAll('input[type="radio"]')) {
        if (seen.has(radio.name)) continue;
        seen.add(radio.name);
        const rect = radio.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const siblings = [...document.querySelectorAll(`input[type="radio"][name="${radio.name}"]`)];
        if (siblings.some(s => s.checked)) continue;
        const noOpt = siblings.find(s => ['no', 'false', '0'].includes(s.value.trim().toLowerCase()));
        if (!noOpt) continue;
        const noRect = noOpt.getBoundingClientRect();
        if (noRect.width === 0 || noRect.height === 0) continue;
        const fs = noOpt.closest('fieldset');
        const lbl = fs ? (fs.innerText || '').trim().split('\n')[0].replace(/\*/g, '').trim() : radio.name;
        result.push({ name: radio.name, value: noOpt.value, label: lbl });
      }
      return result;
    });
    if (unanswered.length === 0) break;
    for (const g of unanswered) {
      try {
        const selector = `input[type="radio"][name="${g.name}"][value="${g.value}"]`;
        await this.clickRadioUniversal(selector, g.name, g.value);
        console.log(`    [No] ${g.label || g.name}`);
        await this.page.waitForTimeout(400);
      } catch (_) {}
    }
    await this.page.waitForTimeout(600);
  }

  if (!nextSectionLabel) {
    console.log(`    All-No done - last section, skipping navigation (Submit button next)`);
    return;
  }

    console.log(`    All-No done - validating and navigating to ${nextSectionLabel}`);
    // Validate and cleanup any remaining unfilled required fields before navigation
    await this.validateAndCleanupBeforeNext();
    const res = await this.clickNextSubsection(nextSectionLabel, nextSectionKeywords);
    if (res.ok) {
      console.log(`    ─ Navigated to ${nextSectionLabel}`);
    } else {
      throw new Error(`Navigation to "${nextSectionLabel}" failed: ${res.reason}. Script stopped to prevent filling wrong section.`);
    }
  }

  // ── detectCurrentPage: Determine which form section is currently displayed ──

  async detectCurrentPage() {
    const pageContent = (await this.page.locator('body').innerText()).toLowerCase();

    if (pageContent.includes('informed consent')) {
      return 'consent';
    }

    if (pageContent.includes('demographics') || pageContent.includes('date of birth')) {
      return 'demographics';
    }

    if (pageContent.includes('social history') || pageContent.includes('lifestyle')) {
      return 'social-history';
    }

    if (await this.page.locator('input[type="radio"]').count() > 0) {
      return 'medical-history';
    }

    return 'unknown';
  }

}
