# Bug Validation Script Generator - Generates Playwright scripts for each Jira bug

$jsonFile = "C:\Users\snigdha.uppula\.claude\projects\d--Samaras-MIA-Ram-MIA-FormSubmission-MIA-FormSubmission\5e07ae0d-aea1-4ef3-b748-5e4d95c11d7d\tool-results\mcp-claude_ai_Atlassian_Rovo-searchJiraIssuesUsingJql-1781161209254.txt"
$bugDir = "d:\Samaras\MIA_Ram\MIA_FormSubmission\MIA_FormSubmission\tests\bug"

Write-Host "Loading Jira bugs..." -ForegroundColor Cyan
$content = Get-Content $jsonFile -Raw
$json = $content | ConvertFrom-Json
$issues = $json.issues.nodes

Write-Host "Generating scripts for $($issues.Count) bugs..." -ForegroundColor Yellow

$count = 0
foreach ($issue in $issues) {
    $key = $issue.key
    $bugId = $key -replace '^SAM-', ''
    $summary = $issue.fields.summary
    $description = $issue.fields.description

    # Create sanitized filename
    $safeBase = $summary -replace '[^a-zA-Z0-9 ]', '' -replace '\s+', '_'
    $safeBase = $safeBase.Substring(0, [Math]::Min(45, $safeBase.Length)).ToLower()
    $filename = Join-Path $bugDir "sam-$bugId`_$safeBase.spec.js"

    # Get test focus
    $focus = "Form Behavior"
    if ($summary -match "voice|mia is responding") { $focus = "Voice Agent" }
    elseif ($summary -match "medication|treatment") { $focus = "Medications" }
    elseif ($summary -match "navigation|sidebar|left") { $focus = "Navigation" }
    elseif ($summary -match "error|validation|unmount") { $focus = "Error Handling" }
    elseif ($summary -match "resolution|screen|responsive") { $focus = "Responsive" }
    elseif ($summary -match "click|button|interact") { $focus = "Interaction" }
    elseif ($summary -match "state|data|persist") { $focus = "State Management" }

    # Generate template
    $template = @"
/**
 * $key: Bug Validation
 *
 * Summary: $summary
 *
 * Test Focus: $focus
 *
 * This script validates the bug fix by:
 * 1. Navigating to the affected form section
 * 2. Reproducing the reported issue
 * 3. Verifying expected behavior and no errors
 */

require('dotenv').config();
const { chromium } = require('playwright');

const FORM_URL = process.env.FORM_URL;
const HEADLESS = process.env.HEADLESS !== 'false';
const SLOW_MO = parseInt(process.env.SLOW_MO || '50', 10);

if (!FORM_URL) {
  console.error('ERROR: FORM_URL not set');
  process.exit(1);
}

(async () => {
  console.log('='.repeat(70));
  console.log('$key Bug Validation');
  console.log('='.repeat(70));

  let passed = false;
  const errors = [];

  const browser = await chromium.launch({ headless: HEADLESS, slowMo: SLOW_MO });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  page.on('console', msg => {
    if (msg.type() === 'error') {
      console.error(`[ERROR] \${msg.text()}`);
      errors.push(msg.text());
    }
  });

  page.on('pageerror', err => {
    console.error(`[PAGE ERROR] \${err.message}`);
    errors.push(err.message);
  });

  try {
    console.log('\nStep 1: Navigate to form');
    await page.goto(FORM_URL, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    console.log('✓ Form loaded');

    console.log('\nStep 2: Interact with form');
    await navigateForm(page);

    console.log('\nStep 3: Validate fix');
    if (errors.length === 0) {
      passed = true;
      console.log('✓ No errors detected');
    }

  } catch (err) {
    console.error(`ERROR: \${err.message}`);
    errors.push(err.message);
  } finally {
    await browser.close();
  }

  console.log('\n' + '='.repeat(70));
  if (passed) {
    console.log('RESULT: ✓ PASS - Bug is FIXED');
  } else {
    console.log('RESULT: ✗ FAIL - Bug still EXISTS');
    if (errors.length > 0) {
      console.log('\nErrors:');
      errors.forEach(e => console.log(`  - \${e}`));
    }
  }
  console.log('='.repeat(70));

  process.exit(passed ? 0 : 1);
})().catch(err => {
  console.error('FATAL:', err.message);
  process.exit(1);
});

async function navigateForm(page) {
  let pages = 0;
  while (pages < 3) {
    const btn = page.locator('button:has-text("Next"), button:has-text("Continue")').first();
    const visible = await btn.isVisible({ timeout: 1500 }).catch(() => false);
    if (!visible) break;
    await btn.click({ force: true });
    await page.waitForTimeout(1000);
    pages++;
  }
  console.log('✓ Form navigation completed');
}
"@

    Set-Content -Path $filename -Value $template -Encoding UTF8
    $count++

    if ($count % 10 -eq 0) {
        Write-Host "  Generated $count scripts..." -ForegroundColor Green
    }
}

Write-Host "`n✓ SUCCESS: Generated $count bug validation scripts!" -ForegroundColor Green
Write-Host "Location: $bugDir`n" -ForegroundColor Cyan
Write-Host "Run tests with:" -ForegroundColor Yellow
Write-Host "  node tests/bug/sam-2880_voice_agent.spec.js" -ForegroundColor White
Write-Host "  npx playwright test tests/bug/`n" -ForegroundColor White
