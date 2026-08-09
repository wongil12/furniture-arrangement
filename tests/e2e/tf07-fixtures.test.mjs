import assert from "node:assert/strict";
import test from "node:test";
import { tf07CriticalFlows, tf07Viewports, tf07ZoomLevels, validateTf07FixtureContract } from "./tf07.browser.config.mjs";

test("TF-07 fixture contract has F1 through F5 and its required input evidence", () => {
  assert.deepEqual(tf07CriticalFlows.map((flow) => flow.id), ["F1", "F2", "F3", "F4", "F5"]);
  assert.equal(validateTf07FixtureContract().flows, 5);
});

test("TF-07 fixture contract has the approved viewport and zoom matrix", () => {
  assert.deepEqual(tf07Viewports.map((viewport) => viewport.width), [320, 768, 1024, 1440]);
  assert.deepEqual(tf07ZoomLevels, [200, 400]);
});
