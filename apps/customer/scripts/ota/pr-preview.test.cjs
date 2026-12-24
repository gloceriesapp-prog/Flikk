/* global __dirname */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { plan } = require('../pr-preview-plan.cjs');

test('native changes never go out as an update, and builds need the label', () => {
  assert.equal(plan(false, false).kind, 'update');
  assert.equal(plan(false, true).kind, 'update');
  assert.equal(plan(true, false).kind, 'none');
  assert.equal(plan(true, true).kind, 'build');
});
test('pull request previews stay off the channel that production promotes from', () => {
  const root = path.resolve(__dirname, '../../../..');
  const { build } = JSON.parse(fs.readFileSync(path.join(root, 'apps/customer/eas.json')));
  assert.equal(build['pr-preview'].channel, 'pr-preview');
  assert.equal(build['pr-preview'].extends, 'preview');
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/customer-pr-preview.yml'), 'utf8');
  assert.match(workflow, /--channel pr-preview /);
  assert.doesNotMatch(workflow, /--channel (preview|production)\b/);
  assert.doesNotMatch(workflow, /pull_request_target/);
  assert.match(workflow, /head\.repo\.full_name == github\.repository/);
});
