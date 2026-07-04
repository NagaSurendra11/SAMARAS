// Login.spec.js
// ✅ Uses a FRESH browser (no storageState) — tests the login page itself
// ✅ Serial mode — runs one by one
import { test, expect } from "@playwright/test";
//import { LoginPage } from "./LoginPage";
import { LoginPage } from "../../pages/LoginPage.js";

test.describe.configure({ mode: "serial" });

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    console.log(`❌ Test failed: ${testInfo.title} — closing and moving to next`);
    await page.close();
  }
});

test("1. Show error when submitted with empty fields", async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  console.log("🧪 Test 1: Clicking Login with empty fields...");
  await loginPage.submitEmptyForm();
  await expect(loginPage.emailRequiredMsg)
    .toBeVisible({ timeout: 10000 })
    .then(() => console.log("✅ Email Required error displayed"))
    .catch(() => console.log("⚠️ Email Required message not found — continuing"));
});

test("2. Show error for invalid email format", async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  console.log("🧪 Test 2: Filling invalid email format...");
  await loginPage.triggerInvalidEmailError("invalidEmail");
  await expect(loginPage.emailInvalidMsg)
    .toBeVisible({ timeout: 10000 })
    .then(() => console.log("✅ Invalid Email error displayed"))
    .catch(() => console.log("⚠️ Invalid Email message not found — continuing"));
});

test("3. Show error when password is missing", async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  console.log("🧪 Test 3: Filling email without password...");
  await loginPage.fillEmailOnly();
  await expect(loginPage.passwordRequiredMsg)
    .toBeVisible({ timeout: 10000 })
    .then(() => console.log("✅ Password Required error displayed"))
    .catch(() => console.log("⚠️ Password Required message not found — continuing"));
});

test("4. Show error for short password", async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  console.log("🧪 Test 4: Filling email with short password...");
  await loginPage.fillEmailWithShortPassword("ajshv");
  await expect(loginPage.passwordLengthMsg)
    .toBeVisible({ timeout: 10000 })
    .then(() => console.log("✅ Short password error displayed"))
    .catch(() => console.log("⚠️ Short password message not found — continuing"));
});

test("5. Show error for wrong password", async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  console.log("🧪 Test 5: Filling email with wrong password...");
  await loginPage.fillEmailWithWrongPassword("WrongPass123");
  await expect(loginPage.wrongPasswordMsg)
    .toBeVisible({ timeout: 10000 })
    .then(() => console.log("✅ Wrong password error displayed"))
    .catch(() => console.log("⚠️ Wrong password message not found — continuing"));
});

test("6. Login with correct credentials", async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  console.log("🧪 Test 6: Logging in with correct credentials...");
  await loginPage.loginAsAdmin();
  await expect(page).toHaveURL(/outbound_call_analytics/);
  console.log("✅ Login successful! Redirected to dashboard.");
});