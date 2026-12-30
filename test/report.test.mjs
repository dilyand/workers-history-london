import { test } from "node:test";
import assert from "node:assert/strict";
import { reportUrl } from "../lib/report.js";

test("report link survives punctuation in names", () => {
  const link = new URL(reportUrl({ email: "reports@example.com", tour: "Women's & Workers' London", page: "3. Café? 100%", url: "https://example.com/stop/cafe/" }));
  assert.equal(link.protocol, "mailto:");
  assert.equal(link.pathname, "reports@example.com");
  assert.equal(link.searchParams.get("subject"), "Women's & Workers' London: 3. Café? 100%");
  const body = link.searchParams.get("body");
  assert.match(body, /\r\nPage: 3\. Café\? 100%\r\n/);
  assert.ok(body.endsWith("Link: https://example.com/stop/cafe/"));
});
