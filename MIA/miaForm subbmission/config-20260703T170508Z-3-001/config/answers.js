/**
 * Answer configuration for the medical intake form.
 *
 * RADIO ANSWERS:
 *   Set DEFAULT_RADIO_ANSWER in .env to "yes" or "no" for all questions.
 *   To override specific questions, add them to QUESTION_OVERRIDES below
 *   using a substring of the question label text as the key.
 *
 * TEXT ANSWERS:
 *   Add entries keyed on a substring of the placeholder or label.
 *
 * DATE ANSWERS:
 *   Format: YYYY-MM-DD
 */

const QUESTION_OVERRIDES = {
  // Example: force "yes" for Asthma regardless of default
  // 'Asthma': 'yes',
};

const TEXT_ANSWERS = {
  // Keyed on placeholder or label substring (case-insensitive)
  'first name':   'John',
  'last name':    'Smith',
  'name':         'John Smith',
  'email':        'john.smith@example.com',
  'phone':        '5551234567',
  'address':      '123 Main St',
  'city':         'New York',
  'state':        'NY',
  'zip':          '10001',
  'notes':        'N/A',
  'comments':     'N/A',
  'description':  'N/A',
  'specify':      'N/A',
  'explain':      'N/A',
  'details':      'N/A',
  'other':        'N/A',
};

const DATE_ANSWERS = {
  // Keyed on placeholder or label substring (case-insensitive)
  'birth':        '1980-01-15',
  'date':         '2024-01-01',
  'start':        '2024-01-01',
  'end':          '2024-12-31',
};

const SELECT_ANSWERS = {
  // Keyed on select name/id/label substring (case-insensitive)
  // Will pick the first option whose text includes this value
  'gender':       'Male',
  'sex':          'Male',
  'state':        'New York',
  'country':      'United States',
};

module.exports = { QUESTION_OVERRIDES, TEXT_ANSWERS, DATE_ANSWERS, SELECT_ANSWERS };
