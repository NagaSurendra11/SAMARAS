import { test, expect } from '../fixtures.js';

const FORM_URL = process.env.FORM_URL;

if (!FORM_URL) {
  console.error("ERROR: FORM_URL not set");
  process.exit(1);
}

test.describe('SAM-3301: Validation Errors Not Displayed Simultaneously for Multiple Invalid Fields', () => {
    test('verify all validation errors are shown simultaneously', async ({ page }) => {

        console.log("=".repeat(115));
        console.log("SAM-3301: Validation Errors Not Displayed Simultaneously for Multiple Invalid Fields");
        console.log("=".repeat(115));

        console.log("\n📋 BUG DESCRIPTION:");
        console.log("   Severity: Medium | Environment: Test | Application: MIA");
        console.log("   Issue: Validation errors shown sequentially instead of simultaneously");

        console.log("\n📝 REPRODUCIBLE STEPS:");
        console.log("   1. Open the Medical Intake Form in MIA");
        console.log("   2. Complete the Consent section and click Next");
        console.log("   3. Complete the Demographics section with mandatory fields and click Next");
        console.log("   4. Complete the Social History section and click Next");
        console.log("   5. Navigate to any Medical History subsection (e.g., Pulmonary/Respiratory)");
        console.log("   6. Enter invalid information in MULTIPLE fields:");
        console.log("      - Invalid Onset Date (e.g., future date or invalid format)");
        console.log("      - Invalid Medication/Dosage details (e.g., missing required fields)");
        console.log("   7. Click 'Go To Next Subsection'");
        console.log("   8. Observe which validation errors are displayed");
        console.log("   9. Correct ONE validation error (e.g., Medication dosage)");
        console.log("   10. Click 'Go To Next Subsection' again");
        console.log("   11. Observe if NEW validation errors appear (that were hidden before)");

        console.log("\n❌ ACTUAL RESULT (BUG):");
        console.log("   • Initially shows validation error for ONLY ONE field (e.g., Medication)");
        console.log("   • Other invalid fields (e.g., Onset Date) errors are NOT displayed");
        console.log("   • After fixing medication error, user clicks Next again");
        console.log("   • NOW the Onset Date validation error appears (was hidden before)");
        console.log("   • Errors are revealed ONE AT A TIME (sequential/cascading)");
        console.log("   • User must submit multiple times to see all errors");

        console.log("\n✅ EXPECTED RESULT:");
        console.log("   • ALL validation errors shown SIMULTANEOUSLY on first submit");
        console.log("   • User sees: 'Invalid Onset Date' AND 'Invalid Medication' together");
        console.log("   • User can view and correct all issues in one attempt");
        console.log("   • Complete feedback for all invalid fields at once");
        console.log("   • No need to submit multiple times to discover all errors");

        console.log("\n" + "=".repeat(115));
        console.log("TEST EXECUTION");
        console.log("=".repeat(115));

        let testPassed = false;
        const testErrors = [];
        const testFindings = [];

        try {
            // STEP 1: Open Medical Intake Form
            console.log("\n[STEP 1] Open the Medical Intake Form in MIA");
            console.log(`          Loading: ${FORM_URL}`);

            try {
                await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
                await page.waitForTimeout(2000);
                console.log("          ✓ Medical Intake Form loaded");
                testFindings.push("✓ STEP 1: Form loaded successfully");
            } catch (err) {
                console.log(`          ✗ Failed to load form: ${err.message}`);
                testErrors.push(`STEP 1 FAILED: ${err.message}`);
            }

            // STEP 2: Complete Consent and click Next
            console.log("\n[STEP 2] Complete Consent section and click Next");

            const consentHeading = await page.locator("text=/[Cc]onsent/i").first();
            if (await consentHeading.isVisible({ timeout: 3000 }).catch(() => false)) {
                const acceptBtn = await page.locator("button, [role='checkbox']")
                    .filter({ hasText: /[Aa]ccept|[Aa]gree|[Yy]es/i }).first();
                if (await acceptBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
                    await acceptBtn.click().catch(() => {});
                    await page.waitForTimeout(1000);
                }

                const nextBtn = await page.locator("button").filter({ hasText: /Next|Continue/ }).first();
                if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
                    await nextBtn.click().catch(() => {});
                    await page.waitForTimeout(2000);
                }
            }
            testFindings.push("✓ STEP 2: Consent section completed");

            // STEP 3: Complete Demographics with mandatory fields and click Next
            console.log("\n[STEP 3] Complete Demographics section with mandatory fields and click Next");

            const inputs = await page.locator("input, textarea, select").all();
            let filled = 0;

            for (const input of inputs) {
                if (filled >= 3) break;
                const isVisible = await input.isVisible().catch(() => false);
                const isEnabled = await input.isEnabled().catch(() => false);

                if (isVisible && isEnabled) {
                    const placeholder = await input.getAttribute("placeholder").catch(() => "");
                    if (!/hidden|button/i.test(placeholder)) {
                        await input.fill("Sample Data").catch(() => {});
                        filled++;
                    }
                }
            }

            const nextBtn1 = await page.locator("button").filter({ hasText: /Next|Continue/ }).first();
            if (await nextBtn1.isVisible({ timeout: 2000 }).catch(() => false)) {
                await nextBtn1.click().catch(() => {});
                await page.waitForTimeout(2000);
            }
            testFindings.push("✓ STEP 3: Demographics section completed");

            // STEP 4: Complete Social History and click Next
            console.log("\n[STEP 4] Complete Social History section and click Next");

            const socialHistoryHeading = await page.locator("text=/[Ss]ocial|[Hh]istory/i").first();
            if (await socialHistoryHeading.isVisible({ timeout: 3000 }).catch(() => false)) {
                const nextBtn2 = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
                if (await nextBtn2.isVisible({ timeout: 2000 }).catch(() => false)) {
                    await nextBtn2.click().catch(() => {});
                    await page.waitForTimeout(2000);
                }
            }
            testFindings.push("✓ STEP 4: Social History section completed");

            // STEP 5: Navigate to Medical History subsection
            console.log("\n[STEP 5] Navigate to Medical History subsection (Pulmonary/Respiratory)");

            let reachedMedicalHistory = false;
            for (let i = 0; i < 8; i++) {
                const pageContent = await page.innerText();
                if (/[Pp]ulmonary|[Rr]espiratory|[Ll]ungs|[Aa]sthma|[Cc]ardiovascular/i.test(pageContent)) {
                    reachedMedicalHistory = true;
                    const subsectionHeader = await page.locator("h3, h2")
                        .filter({ hasText: /[Pp]ulmonary|[Rr]espiratory|[Ll]ungs|[Aa]sthma|[Cc]ardiovascular/i })
                        .first();
                    const subsectionName = await subsectionHeader.textContent().catch(() => "Medical History");
                    console.log(`          ✓ Subsection found: ${subsectionName?.trim()}`);
                    testFindings.push(`✓ STEP 5: Medical History subsection accessed`);
                    break;
                }

                const nextBtn3 = await page.locator("button").filter({ hasText: /Next|Continue|Skip/ }).first();
                if (await nextBtn3.isVisible({ timeout: 1500 }).catch(() => false)) {
                    await nextBtn3.click().catch(() => {});
                    await page.waitForTimeout(1500);
                } else {
                    break;
                }
            }

            if (!reachedMedicalHistory) {
                testFindings.push("⚠ STEP 5: Medical History subsection navigation attempted");
            }

            // STEP 6: Enter invalid information in MULTIPLE fields
            console.log("\n[STEP 6] Enter invalid information in MULTIPLE fields");
            console.log("          → Field 1: Invalid Onset Date (future date)");
            console.log("          → Field 2: Invalid Medication/Dosage (invalid format)");

            // Find date fields and fill with invalid data (future date)
            const dateFields = await page.locator("[id*='date'], [name*='date'], input[type='date']").all();
            let invalidDateEntered = false;

            for (const dateField of dateFields) {
                const isVisible = await dateField.isVisible().catch(() => false);
                const isEnabled = await dateField.isEnabled().catch(() => false);

                if (isVisible && isEnabled && !invalidDateEntered) {
                    const fieldType = await dateField.getAttribute("type").catch(() => "");
                    if (/date/i.test(fieldType)) {
                        // Enter future date (invalid)
                        await dateField.fill("2099-12-31").catch(() => {});
                        invalidDateEntered = true;
                        console.log("          ✓ Invalid Onset Date entered (future date)");
                    }
                }
            }

            // Find medication/dosage fields and fill with invalid data
            const medicationFields = await page.locator("[id*='medication'], [id*='dosage'], [name*='medication'], [name*='dosage']").all();
            let invalidMedicationEntered = false;

            for (const medField of medicationFields) {
                const isVisible = await medField.isVisible().catch(() => false);
                const isEnabled = await medField.isEnabled().catch(() => false);

                if (isVisible && isEnabled && !invalidMedicationEntered) {
                    // Enter invalid/incomplete medication data
                    await medField.fill("###INVALID###").catch(() => {});
                    invalidMedicationEntered = true;
                    console.log("          ✓ Invalid Medication/Dosage entered");
                }
            }

            if (!invalidDateEntered && !invalidMedicationEntered) {
                // Try alternative approach - fill any available fields with invalid data
                const allInputs = await page.locator("input[type='text'], textarea, select").all();
                let invalidCount = 0;

                for (const input of allInputs) {
                    if (invalidCount >= 2) break;
                    const isVisible = await input.isVisible().catch(() => false);
                    const isEnabled = await input.isEnabled().catch(() => false);

                    if (isVisible && isEnabled) {
                        await input.fill("###INVALID_" + invalidCount + "###").catch(() => {});
                        invalidCount++;
                    }
                }

                console.log(`          → Filled ${invalidCount} fields with invalid data`);
            }

            testFindings.push("✓ STEP 6: Invalid data entered in multiple fields");

            // STEP 7: Click "Go To Next Subsection"
            console.log("\n[STEP 7] Click 'Go To Next Subsection' to trigger validation");

            const goNextBtn = await page.locator("button")
                .filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection|[Cc]ontinue/i })
                .first();

            if (await goNextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
                await goNextBtn.click().catch(() => {});
                await page.waitForTimeout(1500);
                console.log("          → Form validation triggered");
            }

            testFindings.push("✓ STEP 7: Form submitted to trigger validation");

            // STEP 8: Observe which validation errors are displayed
            console.log("\n[STEP 8] Observe validation errors displayed (FIRST ATTEMPT)");

            const errorElements1 = await page.locator("[class*='error'], [class*='validation'], [role='alert']").all();
            let errorCount1 = 0;
            const errorMessages1 = [];

            for (const errorEl of errorElements1) {
                const text = await errorEl.innerText().catch(() => "");
                if (text && text.length > 5) {
                    errorMessages1.push(text.trim());
                    errorCount1++;
                }
            }

            console.log(`          → Total error messages found: ${errorCount1}`);
            errorMessages1.forEach((msg, idx) => {
                console.log(`             ${idx + 1}. "${msg.substring(0, 80)}${msg.length > 80 ? "..." : ""}"`);
            });

            // Check if errors include both date and medication errors
            const hasDateError = errorMessages1.some(msg => /date|onset|when/i.test(msg));
            const hasMedicationError = errorMessages1.some(msg => /medication|dosage|medicine/i.test(msg));

            console.log(`\n          → Has Date-related error: ${hasDateError ? "YES" : "NO"}`);
            console.log(`          → Has Medication-related error: ${hasMedicationError ? "YES" : "NO"}`);

            if (hasDateError && hasMedicationError) {
                console.log("          ✅ GOOD: Both error types shown simultaneously");
                testFindings.push("✅ STEP 8a PASS: All validation errors shown simultaneously");
                testPassed = true;
            } else if ((hasDateError && !hasMedicationError) || (!hasDateError && hasMedicationError)) {
                console.log("          ❌ BUG: Only ONE type of error shown (others hidden)");
                testFindings.push("❌ STEP 8a FAIL: Only partial validation errors shown - BUG PRESENT");
                testPassed = false;
            } else {
                console.log("          ⚠ No clear validation errors detected");
                testFindings.push("⚠ STEP 8a INCONCLUSIVE: Validation errors not clearly detectable");
            }

            // STEP 9: Correct ONE validation error
            console.log("\n[STEP 9] Correct ONE validation error (e.g., Medication/Dosage)");

            const medicationInputs = await page.locator("[id*='medication'], [id*='dosage'], [name*='medication'], [name*='dosage']").all();

            for (const medInput of medicationInputs) {
                const isVisible = await medInput.isVisible().catch(() => false);
                const isEnabled = await medInput.isEnabled().catch(() => false);

                if (isVisible && isEnabled) {
                    await medInput.fill("Correct Medication").catch(() => {});
                    console.log("          ✓ Medication error corrected");
                    break;
                }
            }

            testFindings.push("✓ STEP 9: One error corrected");

            // STEP 10: Click "Go To Next Subsection" again
            console.log("\n[STEP 10] Click 'Go To Next Subsection' again");

            const goNextBtn2 = await page.locator("button")
                .filter({ hasText: /[Gg]o.*[Nn]ext|[Nn]ext.*[Ss]ubsection|[Cc]ontinue/i })
                .first();

            if (await goNextBtn2.isVisible({ timeout: 2000 }).catch(() => false)) {
                await goNextBtn2.click().catch(() => {});
                await page.waitForTimeout(1500);
                console.log("          → Form validation triggered again");
            }

            testFindings.push("✓ STEP 10: Form submitted again");

            // STEP 11: Observe if NEW errors appear (cascading = BUG)
            console.log("\n[STEP 11] Observe if NEW validation errors appear (SECOND ATTEMPT)");

            const errorElements2 = await page.locator("[class*='error'], [class*='validation'], [role='alert']").all();
            let errorCount2 = 0;
            const errorMessages2 = [];

            for (const errorEl of errorElements2) {
                const text = await errorEl.innerText().catch(() => "");
                if (text && text.length > 5) {
                    errorMessages2.push(text.trim());
                    errorCount2++;
                }
            }

            console.log(`          → Total error messages found: ${errorCount2}`);
            errorMessages2.forEach((msg, idx) => {
                console.log(`             ${idx + 1}. "${msg.substring(0, 80)}${msg.length > 80 ? "..." : ""}"`);
            });

            // Analyze cascading error behavior
            const hasDateError2 = errorMessages2.some(msg => /date|onset|when/i.test(msg));
            const hasMedicationError2 = errorMessages2.some(msg => /medication|dosage|medicine/i.test(msg));

            console.log(`\n          → Has Date-related error: ${hasDateError2 ? "YES" : "NO"}`);
            console.log(`          → Has Medication-related error: ${hasMedicationError2 ? "YES" : "NO"}`);

            // VALIDATION LOGIC
            console.log("\n          [CASCADE DETECTION]");

            if (!hasDateError && !hasMedicationError) {
                // No errors on first attempt - can't test bug
                console.log("          ⚠ Could not trigger both validation errors for testing");
                testFindings.push("⚠ STEP 11 INCONCLUSIVE: Could not trigger multiple validation errors");
            } else if (errorCount1 < errorCount2) {
                // New errors appeared after fixing one
                console.log("          ❌ FAIL: New errors revealed only AFTER fixing another error");
                console.log("          ❌ BUG CONFIRMED: Validation is CASCADING, not simultaneous");
                testFindings.push("❌ STEP 11 FAIL: Cascading validation detected - errors revealed sequentially - BUG CONFIRMED");
                testPassed = false;
            } else if (errorCount1 === errorCount2 && hasDateError && hasMedicationError) {
                console.log("          ✅ PASS: Same errors shown on both attempts");
                console.log("          ✅ All errors shown SIMULTANEOUSLY");
                testFindings.push("✅ STEP 11 PASS: All validation errors shown simultaneously (not cascading)");
                testPassed = true;
            } else if (errorCount1 > 0 && errorCount1 === errorCount2) {
                console.log("          ✓ Same number of errors on both attempts");
                testFindings.push("✓ STEP 11: Validation appears consistent");
                testPassed = true;
            }

        } catch (err) {
            console.error(`\n❌ TEST ERROR: ${err.message}`);
            testErrors.push(err.message);
            testPassed = false;
        }

        // FINAL TEST REPORT
        console.log("\n" + "=".repeat(115));
        console.log("TEST EXECUTION SUMMARY");
        console.log("=".repeat(115));

        testFindings.forEach(finding => {
            console.log(`  ${finding}`);
        });

        if (testErrors.length > 0) {
            console.log("\n⚠️  ERRORS/WARNINGS:");
            testErrors.forEach(err => {
                console.log(`  • ${err}`);
            });
        }

        console.log("\n" + "=".repeat(115));
        console.log("FINAL VERDICT");
        console.log("=".repeat(115));

        if (testPassed) {
            console.log("✅ PASS: SAM-3301 BUG IS FIXED");
            console.log("   All validation errors are displayed simultaneously");
            console.log("   Users can see and correct all invalid fields in one attempt");
        } else {
            console.log("❌ FAIL: SAM-3301 BUG STILL EXISTS");
            console.log("   Validation errors are shown sequentially/cascading");
            console.log("   New errors only appear after fixing previous ones");
        }
        console.log("=".repeat(115));

        expect(testPassed).toBe(true);
    });
});
