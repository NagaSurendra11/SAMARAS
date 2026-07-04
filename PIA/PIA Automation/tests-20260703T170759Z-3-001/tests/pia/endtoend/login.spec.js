import { test, expect } from '../../fixtures.js';
import dotenv from 'dotenv';
import { LoginPage } from '../../../pages/LoginPage.js';

dotenv.config();

test('PIA Login Page Validation Flow', async ({ page }) => {

  test.setTimeout(120000);

  const XRAY_TEST_KEY = 'PIA-393';

  test.info().annotations.push({
    type: 'test_key',
    description: XRAY_TEST_KEY,
  });

  const login = new LoginPage(page);

  await page.goto(process.env.BASE_URL, {
    waitUntil: 'networkidle'
  });

  console.log('PIA Login page opened');

  // ================================
  // Verify placeholders
  // ================================

  await expect(login.email)
    .toHaveAttribute('placeholder', 'you@company.com');

  await expect(login.password)
    .toHaveAttribute('type', 'password');

  console.log('Placeholders validated');

  // ================================
  // Verify login page elements
  // ================================

  await expect(login.email).toBeVisible();
  await expect(login.password).toBeVisible();
  await expect(login.loginBtn).toBeVisible();

  console.log('Login page elements visible');

  // ================================
  // Verify email input
  // ================================

  await login.email.clear();
  await login.email.fill('testuser@company.com');

  await expect(login.email)
    .toHaveValue('testuser@company.com');

  console.log('Email field validation completed');

  // ================================
  // Verify password input
  // ================================

  await login.password.clear();
  await login.password.fill('Test@123');

  await expect(login.password)
    .toHaveValue('Test@123');

  console.log('Password field validation completed');

  // ================================
  // Empty email validation
  // ================================

  await login.email.clear();

  await login.password.clear();
  await login.password.fill('Test@123');

  await login.loginBtn.click();

  const emptyEmailValidation =
    await login.email.evaluate(
      (el) => el.validationMessage
    );

  expect(emptyEmailValidation)
    .toContain('Please fill');

  console.log('Empty email validation completed');

  // ================================
  // Empty password validation
  // ================================

  await login.email.clear();
  await login.email.fill(process.env.EMAIL);

  await login.password.clear();

  await login.loginBtn.click();

  const emptyPasswordValidation =
    await login.password.evaluate(
      (el) => el.validationMessage
    );

  expect(emptyPasswordValidation)
    .toContain('Please fill');

  console.log('Empty password validation completed');

  // ================================
  // Invalid email format validation
  // ================================

  await login.email.clear();
  await login.email.fill('testuser.com');

  await login.password.clear();
  await login.password.fill('Test@123');

  await login.loginBtn.click();

  const invalidEmailValidation =
    await login.email.evaluate(
      (el) => el.validationMessage
    );

  expect(invalidEmailValidation)
    .toContain('@');

  console.log('Invalid email format validation completed');

  // ================================
  // Invalid password validation
  // ================================

  await login.email.clear();
  await login.email.fill('testuser@company.com');

  await login.password.clear();
  await login.password.fill('Wrong@123');

  await login.loginBtn.click();

  await expect(login.errorMessage)
    .toBeVisible();

  console.log('Invalid password validation completed');

  // ================================
  // Valid login
  // ================================

  await login.email.clear();
  await login.email.fill(process.env.EMAIL);

  await login.password.clear();
  await login.password.fill(process.env.PASSWORD);

  await login.loginBtn.click();

  await page.waitForLoadState('networkidle');

  await expect(page)
    .not.toHaveURL(/login/i);

  console.log('Login successful');

});