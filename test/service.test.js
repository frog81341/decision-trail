import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickIssueKey, projectOf } from '../src/service.js';

test('pickIssueKey prefers a valid input key', () => {
  assert.equal(pickIssueKey({ issueKey: 'eng-42' }), 'ENG-42');
  assert.equal(pickIssueKey({ issueKey: 'not a key' }), null);
});

test('pickIssueKey falls back to Rovo / Jira context and browse URLs', () => {
  assert.equal(pickIssueKey({ context: { jira: { issueKey: 'PLAT-33511' } } }), 'PLAT-33511');
  assert.equal(
    pickIssueKey({ context: { jira: { url: 'https://one-atlas-kaom.atlassian.net/browse/PLAT-33511' } } }),
    'PLAT-33511',
  );
  assert.equal(pickIssueKey({}), null);
});

test('projectOf is the key prefix', () => {
  assert.equal(projectOf('PLAT-33511'), 'PLAT');
});
