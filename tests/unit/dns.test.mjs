import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialDNS,
  traceDNS,
} from "../../packages/visualization-engine/dns.ts";

test("a cold lookup follows both referrals and only caches the authoritative answer", () => {
  const events = Array.from({ length: 9 }, (_, position) =>
    traceDNS({ ...initialDNS, position }),
  );
  assert.equal(events[0].current, undefined);
  assert.deepEqual(
    events.slice(1).map((e) => e.current.to),
    [
      "Resolver",
      "Root",
      "Resolver",
      ".org",
      "Resolver",
      "example.org",
      "Resolver",
      "Device",
    ],
  );
  assert.equal(events[6].cache, "Empty");
  assert.equal(events[7].cache, "60 s left");
  assert.equal(events[8].clock, "09:00:00");
});

test("a hit keeps the original expiry, equality forces a fresh trace", () => {
  for (const ttl of [30, 60, 120]) {
    for (let elapsed = 0; elapsed <= 180; elapsed += 15) {
      const settings = { ...initialDNS, ttl, elapsed };
      const again = traceDNS({ ...settings, position: 9 });
      const end = traceDNS({ ...settings, position: again.total });
      assert.equal(again.total, elapsed < ttl ? 10 : 16);
      assert.equal(
        again.cache,
        elapsed < ttl ? ttl - elapsed + " s left" : "Expired",
      );
      assert.equal(
        end.cache,
        (elapsed < ttl ? ttl - elapsed : ttl) + " s left",
      );
      assert.equal(end.current.to, "Device");
      if (elapsed === 180) assert.equal(end.clock, "09:03:00");
    }
  }
});
