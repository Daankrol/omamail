import { test } from "nsh/test";
import { assert } from "./testing";
import * as Connections from "./connections";

test("connections keep plain, distinct, lower-cased addresses", () => {
  let list = Connections.add(Connections.empty(), "Me@Example.org");
  list = Connections.add(list, "me@example.org");
  list = Connections.add(list, "imap:other@example.org");
  list = Connections.add(list, "not an address");
  list = Connections.add(list, "@example.org");
  assert.deepStrictEqual(Connections.emails(list), ["me@example.org"]);
  assert.ok(Connections.has(list, " ME@example.org "));
  assert.deepStrictEqual(Connections.emails(Connections.remove(list, "ME@example.org")), []);
});

test("connections load only the known version and round-trip", () => {
  const list = Connections.add(Connections.add(Connections.empty(), "a@example.org"), "b@example.org");
  assert.deepStrictEqual(Connections.load(Connections.serialize(list)), list);
  assert.deepStrictEqual(Connections.emails(Connections.load('{"version":2,"accounts":[{"email":"a@example.org"}]}')), []);
  assert.deepStrictEqual(Connections.emails(Connections.load("not json")), []);
  assert.deepStrictEqual(Connections.emails(Connections.load(null)), []);
  assert.deepStrictEqual(
    Connections.emails(Connections.load('{"version":1,"accounts":[{"email":"a@example.org"},"x@y",{"email":"a b@c"}]}')),
    ["a@example.org"],
  );
});
