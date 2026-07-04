export class LoginPage {
  constructor(page) {
    this.page = page;

    this.email     = page.locator('[data-testid="login-email"]');
    this.password  = page.locator('[data-testid="login-password"]');
    this.loginBtn  = page.locator('[data-testid="login-submit"]');

    this.errorMessage = page.locator(
      'text=Invalid email or password'
    );
  }

  async goto() {
    await this.page.goto(process.env.BASE_URL, {
      waitUntil: 'networkidle'
    });

    console.log('PIA application opened successfully');
  }

  async login(email, password) {
    await this.email.fill(email);
    await this.password.fill(password);

    await this.loginBtn.click();
  }
}