import { test, expect } from '../fixtures.js';
import { ApiHelper } from '../../utils/ApiHelper.js';
import dotenv from 'dotenv'; dotenv.config();

test('Cleanup: Delete all sites with empty/N/A names', async () => {
  test.setTimeout(120000);

  const api = new ApiHelper();
  await api.authenticate();

  console.log('\n========== CLEANUP: Deleting N/A Sites ==========\n');
  console.log(' ACTION: Finding all sites with empty/null names');

  const result = await api.deleteEmptyNameSites();

  console.log('\n========== CLEANUP RESULTS ==========');
  console.log(` Total sites with empty names found: ${result.totalFound}`);
  console.log(` Successfully deleted: ${result.deleted}`);
  console.log(` Failed to delete: ${result.failed}`);

  if (result.errors.length > 0) {
    console.log('\n Errors:');
    result.errors.forEach(err => {
      console.log(`   - Site ID: ${err.siteId}, Error: ${err.message || err.error}`);
    });
  }

  console.log('\n========== CLEANUP COMPLETE ==========\n');

  // Verify cleanup
  expect(result.deleted + result.failed).toBe(result.totalFound);
  console.log(' PASSED: All empty-named sites have been processed');
});
