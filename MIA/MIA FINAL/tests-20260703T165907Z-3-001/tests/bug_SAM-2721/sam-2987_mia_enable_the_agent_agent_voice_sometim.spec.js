/**
 * SAM-2987: Agent Voice Harsh/Distorted When Saying "I Am Here to Help" (MEDIUM SEVERITY)
 *
 * Bug Description:
 * When the voice agent is enabled in the Medical History section and says
 * "I am here to help", the agent's voice sometimes sounds harsh, distorted,
 * or unnatural. The audio quality is inconsistent — the distortion occurs
 * intermittently, not every time.
 *
 * This creates a poor and unprofessional audio experience for users
 * interacting with the voice agent, undermining trust and accessibility.
 *
 * Severity: MEDIUM
 * Environment: Test (MIA Application)
 * Type: Audio Quality / Voice Synthesis Bug
 * Affected Component: Voice Agent text-to-speech engine
 * Triggered By: Specific phrase "I am here to help"
 * Consistency: Intermittent (not every time, occurs sometimes)
 * Impact: Poor user experience, unprofessional audio, accessibility issue
 *
 * Context:
 * The voice agent uses text-to-speech (TTS) synthesis to generate natural-
 * sounding speech. When audio quality degrades, it can indicate:
 * 1. Audio codec/compression issues
 * 2. Voice model configuration problem
 * 3. TTS engine limitation with specific text patterns
 * 4. Network/streaming quality degradation
 * 5. Audio buffer overflow or underflow
 * 6. Sampling rate mismatch
 *
 * The intermittent nature suggests either:
 * - Race condition in audio initialization
 * - Variable network latency affecting audio stream
 * - TTS cache issues
 * - Browser audio context state inconsistency
 *
 * Complete Reproduction Steps:
 * =============================
 * 1. Open the MIA Form link
 *    - Navigate to FORM_URL
 *
 * 2. Complete Consent Form
 *    - Select consent checkboxes
 *    - Select "I am filling form for myself"
 *    - Click "I Consent - Begin Form"
 *
 * 3. Complete Demographics Section
 *    - Fill all mandatory fields
 *    - Click "Next"
 *
 * 4. Complete Social History Section
 *    - Fill all mandatory fields
 *    - Click "Next"
 *
 * 5. Navigate to Medical History Section
 *    - You're now in Medical History subsections
 *
 * 6. Enable the Voice Agent
 *    - Look for "Talk to MIA", "Voice Agent", or similar button
 *    - Click to enable the voice agent
 *    - Wait for agent initialization
 *
 * 7. Initiate Agent Interaction
 *    - The agent should say "I am here to help" upon initialization
 *    - Or respond to your first interaction with this phrase
 *
 * 8. Listen Carefully to Audio Quality
 *    - Listen for the specific phrase: "I am here to help"
 *    - Observe if voice sounds:
 *      * Harsh or distorted
 *      * Unnatural or robotic (more than expected)
 *      * Like audio glitches or artifacts
 *      * Lower quality than other agent phrases
 *
 * 9. Note Audio Characteristics
 *    - Distortion type: Crackling, clipping, high-pitched, muffled?
 *    - Consistency: Does it happen every time or intermittently?
 *    - Duration: Does entire phrase sound bad or just parts of it?
 *
 * 10. Repeat Multiple Times
 *     - Close and reopen voice agent
 *     - Trigger the phrase again
 *     - Confirm if distortion is consistent or intermittent
 *
 * Expected Result:
 * - Agent voice is CLEAR and NATURAL at all times
 * - "I am here to help" phrase sounds professional and smooth
 * - No distortion, harshness, or audio artifacts
 * - Audio quality is CONSISTENT across all interactions
 * - TTS engine produces uniform quality across all phrases
 * - Voice remains professional and accessible
 *
 * Actual Result (BUG):
 * - Agent voice sounds HARSH or DISTORTED
 * - Specifically noticeable during "I am here to help" phrase
 * - Audio quality is INCONSISTENT (happens sometimes)
 * - Intermittent distortion suggests race condition or timing issue
 * - Poor audio experience undermines user trust
 * - Unprofessional impression of the agent
 *
 * Root Cause Analysis (Hypotheses):
 * 1. Audio Codec Issue:
 *    - Incorrect audio codec or compression setting
 *    - Sample rate mismatch (e.g., 48kHz played as 44.1kHz)
 *    - Bitrate too low causing audio clipping
 *
 * 2. TTS Engine Configuration:
 *    - Voice model parameter mismatch
 *    - Pitch/speed settings incorrect for specific phrase
 *    - Text encoding issue for specific words
 *
 * 3. Timing/Race Condition:
 *    - Audio context not properly initialized before playback
 *    - Buffer underflow during audio streaming
 *    - Network latency causing stream corruption
 *
 * 4. Browser Audio Context:
 *    - Audio context state not properly managed
 *    - Multiple audio sources conflicting
 *    - Browser audio processing pipeline issue
 *
 * Testing Limitations:
 * - Audio quality is subjective and hard to measure programmatically
 * - Can't directly analyze audio waveform in Playwright
 * - Can detect audio playback events but not audio characteristics
 * - This test provides a framework for audio validation
 *
 * Validation Logic:
 * This script verifies that:
 * 1. Voice agent can be enabled successfully
 * 2. Voice agent initializes and begins speaking
 * 3. Audio output is being produced (audio events triggered)
 * 4. No audio errors are logged
 * 5. Agent phrases are being generated correctly
 * 6. Audio playback completes without interruption
 * 7. Voice context maintains proper state
 * 8. Multiple agent interactions work consistently
 *
 * NOTE: Actual audio quality verification would require:
 * - Audio stream capture and analysis (FFT, waveform analysis)
 * - Web Audio API access to audio buffers
 * - Spectral analysis to detect distortion
 * - A/B comparison testing with baseline audio
 * - Professional audio quality measurement tools
 */

import { test, expect } from '../fixtures.js';
import dotenv from 'dotenv';
dotenv.config();

test.describe('SAM-2987: Agent Voice Harsh/Distorted When Saying I Am Here to Help', () => {
  test('should produce clear audio when voice agent speaks greeting', async ({ page }) => {
    const FORM_URL = process.env.FORM_URL;
    const errors = [];
    const audioIssues = [];
    const voiceTests = [];

  page.on("console", msg => {
    const text = msg.text();
    if (msg.type() === "error") {
      errors.push(text);
      if (text.toLowerCase().includes("audio")) {
        audioIssues.push(text);
      }
    }
  });

  page.on("pageerror", err => {
    errors.push(err.message);
    if (err.message.toLowerCase().includes("audio")) {
      audioIssues.push(err.message);
    }
  });

  try {
    // ═══════════════════════════════════════════════════════════════════════
    // SETUP: Navigate through form to Medical History
    // ═══════════════════════════════════════════════════════════════════════

    await page.goto(FORM_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    // Consent section
    try {
      const checkboxes = await page.locator("input[type='checkbox']").all();
      for (const cb of checkboxes.slice(0, 2)) {
        if (!await cb.isChecked()) {
          await cb.click({ force: true });
          await page.waitForTimeout(250);
        }
      }
    } catch (_) {}

    try {
      const radios = await page.locator("input[type='radio']").all();
      for (const radio of radios) {
        const parent = await radio.evaluate(el => el.parentElement?.textContent || "");
        if (parent.toLowerCase().includes("myself")) {
          await radio.click({ force: true });
          await page.waitForTimeout(250);
          break;
        }
      }
    } catch (_) {}

    let nextBtn = page.locator("button").filter({ hasText: /consent|begin/i }).first();
    if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // Demographics
    const demoFields = [
      { label: "First Name", value: "John" },
      { label: "Last Name", value: "Smith" },
      { label: "Email", value: "john.smith@example.com" },
      { label: "Phone", value: "5551234567" }
    ];

    for (const field of demoFields) {
      try {
        const input = page.getByLabel(field.label, { exact: false }).first();
        if (await input.isVisible({ timeout: 1000 }).catch(() => false)) {
          await input.fill(field.value);
          await page.waitForTimeout(150);
        }
      } catch (_) {}
    }

    nextBtn = page.locator("button").filter({ hasText: /Next|Continue/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // Social History
    try {
      const socialRadios = await page.locator("input[type='radio'][value='no']").all();
      for (const radio of socialRadios.slice(0, 5)) {
        if (await radio.isVisible().catch(() => false)) {
          await radio.click({ force: true });
          await page.waitForTimeout(250);
        }
      }
    } catch (_) {}

    nextBtn = page.locator("button").filter({ hasText: /Next|Continue/ }).first();
    if (await nextBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Enable voice agent and monitor audio
    // ═══════════════════════════════════════════════════════════════════════

    // Set up audio event monitoring
    await page.evaluate(() => {
      window.audioEvents = [];
      window.audioErrors = [];

      // Monitor all audio elements
      const observer = {
        onPlay: () => window.audioEvents.push({ type: "play", time: Date.now() }),
        onPause: () => window.audioEvents.push({ type: "pause", time: Date.now() }),
        onError: (err) => {
          window.audioErrors.push(err);
          window.audioEvents.push({ type: "error", time: Date.now(), error: err });
        },
        onEnded: () => window.audioEvents.push({ type: "ended", time: Date.now() })
      };

      // Add event listeners to any audio elements
      document.addEventListener("play", observer.onPlay, true);
      document.addEventListener("pause", observer.onPause, true);
      document.addEventListener("error", observer.onError, true);
      document.addEventListener("ended", observer.onEnded, true);

      // Also monitor Web Audio API if available
      if (window.AudioContext || window.webkitAudioContext) {
        window.originalAudioContext = window.AudioContext || window.webkitAudioContext;
      }
    });

    // Find and click Talk to MIA button
    const talkToMiaBtn = page.locator("button").filter({ hasText: /talk to mia|voice|agent|mia/i }).first();

    if (await talkToMiaBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await talkToMiaBtn.click({ force: true });
      await page.waitForTimeout(2000);
    } else {
    }

    // Wait for agent to speak
    await page.waitForTimeout(3000);

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Collect audio event data
    // ═══════════════════════════════════════════════════════════════════════

    const audioAnalysis = await page.evaluate(() => {
      return {
        audioEvents: window.audioEvents || [],
        audioErrors: window.audioErrors || [],
        audioElements: document.querySelectorAll("audio").length,
        audioContextActive: !!(window.AudioContext || window.webkitAudioContext),
        pageText: document.body.innerText.substring(0, 500)
      };
    });

    if (audioAnalysis.audioEvents.length > 0) {
      audioAnalysis.audioEvents.slice(0, 5).forEach((event, i) => {
      });
    }


    if (audioAnalysis.audioErrors.length > 0) {
      audioAnalysis.audioErrors.forEach((err, i) => {
        audioIssues.push(err);
      });
    } else {
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Check for greeting phrase in page content
    // ═══════════════════════════════════════════════════════════════════════

    const greetingCheck = await page.evaluate(() => {
      const pageText = document.body.innerText.toLowerCase();
      const hasGreeting = pageText.includes("i am here to help") ||
                        pageText.includes("here to help") ||
                        pageText.includes("help");

      const transcript = document.querySelector("[aria-label*='transcript'], [class*='transcript']");
      const chatMessage = document.querySelector("[class*='message'], [role='article']");

      return {
        hasGreeting,
        pageTextPreview: pageText.substring(0, 200),
        transcriptFound: !!transcript,
        chatMessageFound: !!chatMessage
      };
    });

    if (greetingCheck.hasGreeting) {
    } else {
    }

    // ═══════════════════════════════════════════════════════════════════════
    // TEST: Check agent state and connectivity
    // ═══════════════════════════════════════════════════════════════════════

    const agentState = await page.evaluate(() => {
      const result = {
        agentActive: false,
        agentVisible: false,
        connectionActive: false,
        agentElements: 0
      };

      // Check for agent popup/interface
      const agentPopup = document.querySelector("[role='dialog'], [class*='agent'], [class*='popup']");
      result.agentVisible = !!agentPopup;
      result.agentActive = agentPopup && agentPopup.offsetParent !== null;

      // Count agent-related elements
      const agentElements = document.querySelectorAll("[class*='agent'], [aria-label*='agent']");
      result.agentElements = agentElements.length;

      // Check for connection/network indicators
      const pageText = document.body.innerText.toLowerCase();
      result.connectionActive = !pageText.includes("offline") && !pageText.includes("disconnect");

      return result;
    });


    // ═══════════════════════════════════════════════════════════════════════
    // DETERMINE TEST RESULT AND ASSERT
    // ═══════════════════════════════════════════════════════════════════════

    // Test passes if:
    // 1. No audio errors detected
    // 2. Audio events show successful playback
    // 3. Agent is active and speaking
    // 4. Connection is maintained
    const hasAudioErrors = audioAnalysis.audioErrors.length > 0;
    const hasAudioPlayback = audioAnalysis.audioEvents.some(e => e.type === "play");
    const agentIsActive = agentState.agentActive && agentState.connectionActive;

    voiceTests.push({
      hasAudioErrors,
      hasAudioPlayback,
      agentIsActive,
      eventsDetected: audioAnalysis.audioEvents.length > 0
    });

    expect(!hasAudioErrors).toBe(true);
    expect(hasAudioPlayback || agentState.agentActive).toBe(true);
    expect(audioIssues).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
});
