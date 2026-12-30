import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import assert from "node:assert/strict";
import test from "node:test";
test("BibleYet? otwiera wybrany ekran i ignoruje obce adresy", async () => {
  const handlers = {};
  let notice, url;
  runInNewContext(readFileSync("out/sw.js", "utf8"), {
    self: {
      addEventListener: (name, h) => (handlers[name] = h),
      registration: {
        showNotification: async (title, opts) => {
          notice = { title, ...opts };
        },
      },
    },
    clients: {
      openWindow: async (u) => {
        url = u;
      },
    },
  });
  let task;
  const waitUntil = (p) => (task = p);
  const click = async (action) => {
    handlers.notificationclick({
      action,
      notification: { ...notice, close() {} },
      waitUntil,
    });
    await task;
    return url;
  };
  for (const destination of [
    "camera",
    "prayer",
    "moments",
    "alarms",
    "https://example.org",
  ]) {
    handlers.push({
      data: {
        json: () => ({
          title: "BibleYet?",
          body: "Test",
          actions: true,
          destination,
        }),
      },
      waitUntil,
    });
    await task;
    assert.equal(notice.actions.length, 2);
    assert.equal(
      await click(""),
      destination.startsWith("https") ? "/" : "/?screen=" + destination,
    );
    assert.equal(await click("prayer"), "/?screen=prayer");
    assert.equal(await click("camera"), "/?screen=camera");
  }
  handlers.push({
    data: {
      json: () => {
        throw Error();
      },
      text: () => "Starsza wiadomość",
    },
    waitUntil,
  });
  await task;
  assert.equal(notice.body, "Starsza wiadomość");
  assert.equal(await click(""), "/");
});
