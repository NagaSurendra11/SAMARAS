import { execSync } from 'child_process';
import os from 'os';

function runCommand(command) {
  try {
    return execSync(command, { encoding: 'utf8' }).trim();
  } catch (error) {
    console.error(`Command failed: ${command}`);
    console.error(error.message);
    return null;
  }
}

function getOS() {
  const platform = os.platform();
  if (platform === 'darwin') return 'mac';
  if (platform === 'win32') return 'windows';
  return 'unsupported';
}

export function changeTimezoneToChicago() {
  const systemType = getOS();
  console.log(`Detected OS: ${systemType}`);

  if (systemType === 'mac') {
    console.log('Changing timezone to America/Chicago on macOS...');
    runCommand('sudo systemsetup -settimezone "America/Chicago"');
    const currentTZ = runCommand('sudo systemsetup -gettimezone');
    if (currentTZ && currentTZ.includes('America/Chicago')) {
      console.log('Timezone successfully changed to America/Chicago');
    } else {
      console.log('Failed to change timezone');
    }
  } else if (systemType === 'windows') {
    console.log('Changing timezone to Central Standard Time on Windows...');
    runCommand('tzutil /s "Central Standard Time"');
    const currentTZ = runCommand('tzutil /g');
    if (currentTZ && currentTZ.includes('Central Standard Time')) {
      console.log('Timezone successfully changed to Chicago Time');
    } else {
      console.log('Failed to change timezone');
    }
  } else {
    console.log('Unsupported Operating System');
  }
}
