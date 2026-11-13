import test from 'node:test';
import assert from 'node:assert/strict';
import { popoverPosition, infoButtonMarkup, serviceDetails, serviceWindowRules, servicePolicyBasis } from '../storefront/service-details.mjs';
import { branding } from '../branding.mjs';

test('service details remain visible above a footer trigger without moving the cart', () => {
  const desktop = popoverPosition({ top: 740, bottom: 768, right: 1010 }, { height: 420 }, { width: 1440, height: 900 });
  assert.equal(desktop.top, 312);
  assert.equal(desktop.left, 650);
  const mobile = popoverPosition({ top: 700, bottom: 728, right: 378 }, { height: 960 }, { width: 390, height: 844 });
  assert.equal(mobile.width, 360);
  assert.equal(mobile.top, 12);
  assert.equal(mobile.maxHeight, 680);
  assert.ok(mobile.left >= 12 && mobile.left + mobile.width <= 378);
  assert.ok(mobile.top + mobile.maxHeight <= 692, 'Long details must never cover their trigger and intercept its click');
});

test('explicit date basis controls timing promises without silently treating completion as shipment', () => {
  const shipment = serviceWindowRules('shipment'), completion = serviceWindowRules('completion');
  assert.match(shipment.delayed, /30 days after your item ships/);
  assert.match(shipment.lost, /60 days after your item ships/);
  assert.match(completion.delayed, /30 days after the store marks your order complete/);
  assert.match(completion.lost, /60 days after the store marks your order complete/);
  for (const rules of [shipment, completion]) {
    assert.match(rules.lost, /90 days after the order date/);
    assert.match(rules.delayed, /90 days after the order date/);
    assert.match(rules.damaged, /7 days after the store marks your order complete/);
    assert.equal(rules.damaged, rules.stolen);
  }
  assert.deepEqual(serviceWindowRules(undefined), {});
  assert.deepEqual(serviceWindowRules('unconfirmed'), {});
  assert.equal(servicePolicyBasis('v1-shipment'), 'shipment');
  assert.equal(servicePolicyBasis('v2-completion'), 'completion');
  assert.equal(servicePolicyBasis('v1-shipment-unconfirmed'), undefined);
});

test('narrow screens constrain details to the viewport and the info action cannot submit checkout', () => {
  const small = popoverPosition({ top: 18, bottom: 46, right: 65 }, { height: 300 }, { width: 280, height: 650 });
  assert.equal(small.width, 256);
  assert.equal(small.left, 12);
  assert.equal(small.top, 54);
  assert.match(infoButtonMarkup, /type="button"/);
  assert.match(infoButtonMarkup, /aria-haspopup="dialog"/);
  assert.deepEqual(serviceDetails.issues.map(issue => issue.key), ['damaged', 'lost', 'stolen', 'delayed']);
  assert.doesNotMatch(JSON.stringify(serviceDetails), /\b(?:insurance|insured|underwriting|policyholder|seel)\b|承保|保险/i);
  assert.match(branding.description, /sufficient evidence.*full or partial refund/i);
  assert.match(branding.productDescription, /sufficient evidence.*full or partial refund/i);
  assert.match(serviceDetails.introduction, /sufficient evidence.*full or partial refund/i);
  assert.doesNotMatch(branding.description + branding.productDescription + serviceDetails.introduction, /contact us directly|request support from the store/i);
});
