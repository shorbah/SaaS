#!/usr/bin/env node
/**
 * Master Foundation v7.0.0 — Skill Lint & Multi-Metric SC-001 Verifier
 * Zero external dependencies. Validates evals.json (10-12 cases, 7 categories),
 * SKILL.md budgets & reference links, and SC-001 reduction (bytes, chars, est. tokens).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const SKILL_DIR = path.join(REPO_ROOT, '.agents', 'skills', 'master-foundation');
const SKILL_MD = path.join(SKILL_DIR, 'SKILL.md');
const EVALS_JSON = path.join(SKILL_DIR, 'evals', 'evals.json');

const REQUIRED_CATEGORIES = [
  'profile-fast',
  'profile-strict',
  'routing',
  'security-redline',
  'non-trigger',
  'ai-mcp',
  'advisory'
];

// Frozen v6.5.1 measured baseline (AGENTS.md + SKILL.md + workflow.md)
const BASELINE = {
  bytes: 34336,
  chars: 21935,
  tokens: 8580,
  minReductionPct: 35
};

function estimateTokens(text) {
  let ascii = 0;
  let nonAscii = 0;
  for (const ch of text) {
    if (ch.charCodeAt(0) < 128) ascii++;
    else nonAscii++;
  }
  return Math.ceil(ascii / 4 + nonAscii / 2);
}

function parseFrontmatterDescription(mdText) {
  const fmMatch = mdText.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fmMatch) return null;
  const fm = fmMatch[1];
  const lines = fm.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^description:\s*(.*)$/);
    if (!m) continue;
    const inline = m[1].trim();
    if (inline === '>' || inline === '>-' || inline === '|' || inline === '|-') {
      const collected = [];
      for (let j = i + 1; j < lines.length; j++) {
        if (/^\s+/.test(lines[j])) collected.push(lines[j].trim());
        else break;
      }
      return collected.join(' ');
    }
    return inline.replace(/^["']|["']$/g, '');
  }
  return null;
}

const errors = [];

console.log('--- 1. Checking SKILL.md budgets & reference links ---');
if (!fs.existsSync(SKILL_MD)) {
  errors.push('Missing .agents/skills/master-foundation/SKILL.md');
} else {
  const skillText = fs.readFileSync(SKILL_MD, 'utf8');
  const lineCount = skillText.split(/\r?\n/).length;
  console.log(`  SKILL.md lines: ${lineCount} (limit <= 100)`);
  if (lineCount > 100) {
    errors.push(`SKILL.md exceeds 100 lines (${lineCount})`);
  }

  const desc = parseFrontmatterDescription(skillText);
  if (!desc) {
    errors.push('SKILL.md frontmatter missing description');
  } else {
    console.log(`  SKILL.md description length: ${desc.length} chars (limit <= 1024)`);
    if (desc.length > 1024) {
      errors.push(`SKILL.md description exceeds 1024 chars (${desc.length})`);
    }
    if (!/[\u0600-\u06FF]/.test(desc)) {
      errors.push('SKILL.md description missing Arabic activation keywords');
    }
  }

  const refMatches = [...skillText.matchAll(/references\/([a-zA-Z0-9._-]+\.md)/g)];
  const uniqueRefs = [...new Set(refMatches.map((m) => m[1]))];
  if (uniqueRefs.length === 0) {
    errors.push('SKILL.md does not reference any files under references/');
  }
  for (const refFile of uniqueRefs) {
    const abs = path.join(SKILL_DIR, 'references', refFile);
    if (!fs.existsSync(abs)) {
      errors.push(`Broken reference link in SKILL.md: references/${refFile}`);
    }
  }
  console.log(`  Verified ${uniqueRefs.length} reference links in SKILL.md.`);
}

console.log('\n--- 2. Checking evals/evals.json (10-12 focused cases, 7 categories) ---');
if (!fs.existsSync(EVALS_JSON)) {
  errors.push('Missing .agents/skills/master-foundation/evals/evals.json');
} else {
  try {
    const suite = JSON.parse(fs.readFileSync(EVALS_JSON, 'utf8'));
    if (suite.skill_name !== 'master-foundation') {
      errors.push(`evals.json skill_name must be "master-foundation", got "${suite.skill_name}"`);
    }
    if (!Array.isArray(suite.evals)) {
      errors.push('evals.json "evals" must be an array');
    } else {
      const count = suite.evals.length;
      console.log(`  Eval cases: ${count} (required: 10-12)`);
      if (count < 10 || count > 12) {
        errors.push(`evals.json must contain 10-12 focused cases, found ${count}`);
      }
      const seenCats = new Set();
      const seenIds = new Set();
      for (const c of suite.evals) {
        if (c.id === undefined || c.id === null) errors.push('Eval case missing "id"');
        else if (seenIds.has(c.id)) errors.push(`Duplicate eval case id: ${c.id}`);
        else seenIds.add(c.id);

        for (const field of ['category', 'profile', 'prompt', 'expected_level', 'expected_behavior']) {
          if (typeof c[field] !== 'string' || !c[field].trim()) {
            errors.push(`Eval case ${c.id} missing non-empty "${field}"`);
          }
        }
        if (!Array.isArray(c.assertions) || c.assertions.length === 0) {
          errors.push(`Eval case ${c.id} must have a non-empty assertions array`);
        }
        if (c.category) seenCats.add(c.category);
      }
      for (const reqCat of REQUIRED_CATEGORIES) {
        if (!seenCats.has(reqCat)) {
          errors.push(`evals.json missing required category: "${reqCat}"`);
        }
      }
      console.log(`  Categories covered: ${[...seenCats].sort().join(', ')}`);
    }
  } catch (err) {
    errors.push(`Invalid JSON in evals/evals.json: ${err.message}`);
  }
}

console.log('\n--- 3. Checking SC-001 Multi-Metric Context Reduction (>= 35%) ---');
const sc001Files = [
  'AGENTS.md',
  '.agents/skills/master-foundation/SKILL.md',
  '.agents/skills/master-foundation/references/workflow.md'
];
let totalBytes = 0;
let totalChars = 0;
let totalTokens = 0;
for (const relFile of sc001Files) {
  const abs = path.join(REPO_ROOT, relFile);
  if (!fs.existsSync(abs)) {
    errors.push(`Missing SC-001 measured file: ${relFile}`);
    continue;
  }
  const buf = fs.readFileSync(abs);
  const text = buf.toString('utf8');
  const tok = estimateTokens(text);
  totalBytes += buf.length;
  totalChars += text.length;
  totalTokens += tok;
  console.log(`  ${relFile}: ${buf.length} B | ${text.length} chars | ${tok} est. tokens`);
}

const pctBytes = ((1 - totalBytes / BASELINE.bytes) * 100).toFixed(1);
const pctChars = ((1 - totalChars / BASELINE.chars) * 100).toFixed(1);
const pctTokens = ((1 - totalTokens / BASELINE.tokens) * 100).toFixed(1);
console.log(
  `  TOTAL: ${totalBytes} B (-${pctBytes}% vs ${BASELINE.bytes} B) | ` +
    `${totalChars} chars (-${pctChars}% vs ${BASELINE.chars} chars) | ` +
    `${totalTokens} est. tokens (-${pctTokens}% vs ${BASELINE.tokens} tokens)`
);

if (totalBytes > Math.floor(BASELINE.bytes * (1 - BASELINE.minReductionPct / 100))) {
  errors.push(`SC-001 bytes target missed: ${totalBytes} B (must be <= 22318 B, >= 35% reduction)`);
}
if (totalChars > Math.floor(BASELINE.chars * (1 - BASELINE.minReductionPct / 100))) {
  errors.push(`SC-001 chars target missed: ${totalChars} chars (must be <= 14257 chars, >= 35% reduction)`);
}
if (totalTokens > Math.floor(BASELINE.tokens * (1 - BASELINE.minReductionPct / 100))) {
  errors.push(`SC-001 estimated tokens target missed: ${totalTokens} (must be <= 5577, >= 35% reduction)`);
}

if (errors.length > 0) {
  console.error('\n[skill-lint] FAILED:');
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}

console.log('\n[skill-lint] SUCCESS: SKILL.md, evals.json, links, and SC-001 metrics passed.');
process.exit(0);
