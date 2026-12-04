// custom-elements.json (D017): generated from the code and the declarations, so it cannot drift from either.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildManifest } from "../../scripts/gen-cem.mjs";
import { PicaPicaPicker } from "../../src/index.js";
import { OPTIONS } from "../../src/core/options.js";

const decl = () => {
  const m = buildManifest();
  const mod = m.modules.find((x) => x.path === "src/pica-pica-picker.js");
  return mod.declarations.find((d) => d.tagName === "pica-pica-picker");
};

test("every observed attribute is listed with the property it sets", () => {
  const d = decl();
  const attrs = new Map(d.attributes.map((a) => [a.name, a.fieldName]));
  assert.deepEqual([...attrs.keys()].sort(), [...PicaPicaPicker.observedAttributes].sort());
  assert.equal(attrs.get("selected-id"), "selectedId");
  for (const [name, [attr]] of Object.entries(OPTIONS)) assert.equal(attrs.get(attr), name);
  const fields = new Set(d.members.filter((m) => m.kind === "field").map((m) => m.name));
  for (const f of attrs.values()) assert.ok(fields.has(f), `${f} has no field`);
});

test("fields, events and CSS properties carry their documentation", () => {
  const d = decl();
  const current = d.members.find((m) => m.name === "current");
  assert.match(current.description, /Applied colou?r/);
  assert.equal(current.type.text, "string");
  assert.equal(d.members.find((m) => m.name === "updateComplete").readonly, true);
  assert.ok(d.members.some((m) => m.kind === "method" && m.name === "commit"));
  const cancel = d.events.find((e) => e.name === "cancel");
  assert.match(cancel.description, /Does not bubble/);
  assert.equal(cancel.type.text, "CustomEvent<PickerSelection>");
  const accent = d.cssProperties.find((c) => c.name === "--ppp-accent");
  assert.ok(accent);
  assert.equal(d.cssProperties.find((c) => c.name === "--ppp-cell-size").default, "20px");
  const bare = [...d.members, ...d.events].filter((x) => !x.description).map((x) => x.name);
  assert.deepEqual(bare, [], "every member and event has a doc comment in index.d.ts");
});
