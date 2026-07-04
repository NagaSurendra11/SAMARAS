import fs from 'fs';

const STATE_PATH = './utils/testState.json';

export function saveState(data) {
  fs.writeFileSync(STATE_PATH, JSON.stringify(data, null, 2));
  console.log(`State saved: ${JSON.stringify(data)}`);
}

export function loadState() {
  const raw = fs.readFileSync(STATE_PATH, 'utf-8');
  const state = JSON.parse(raw);
  console.log(`State loaded: ${JSON.stringify(state)}`);
  return state;
}
