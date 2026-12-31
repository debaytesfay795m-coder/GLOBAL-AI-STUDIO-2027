/** Automated unit tests for Telegram Mini App initData HMAC-SHA256 verification. */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";

import { verifyTelegramInitData } from "../miniapp_server.js";

function signInitData(botToken, userId, authDate) {
  const payload = {
    auth_date: String(authDate),
    user: JSON.stringify({ id: userId, first_name: "Abel" }),
  };
  const dataCheckString = Object.keys(payload)
    .sort()
    .map((k) => `${k}=${payload[k]}`)
    .join("\n");
  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken, "utf8").digest();
  const sig = crypto.createHmac("sha256", secretKey).update(dataCheckString, "utf8").digest("hex");
  return new URLSearchParams({ ...payload, hash: sig }).toString();
}

test("valid initData passes verification", () => {
  const now = Math.floor(Date.now() / 1000);
  const signed = signInitData("12345:TEST_TOKEN", 777001, now);
  const user = verifyTelegramInitData(signed, "12345:TEST_TOKEN", 86400, now);
  assert.ok(user);
  assert.equal(user.id, 777001);
});

test("wrong token is rejected", () => {
  const now = Math.floor(Date.now() / 1000);
  const signed = signInitData("12345:REAL_TOKEN", 777001, now);
  assert.equal(verifyTelegramInitData(signed, "12345:WRONG_TOKEN", 86400, now), null);
});

test("expired initData is rejected", () => {
  const old = Math.floor(Date.now() / 1000) - 48 * 3600;
  const signed = signInitData("12345:TEST_TOKEN", 777001, old);
  assert.equal(verifyTelegramInitData(signed, "12345:TEST_TOKEN"), null);
});

test("tampered payload is rejected", () => {
  const now = Math.floor(Date.now() / 1000);
  const signed = signInitData("12345:TEST_TOKEN", 777001, now);
  const tampered = signed.replace("777001", "999999");
  assert.equal(verifyTelegramInitData(tampered, "12345:TEST_TOKEN", 86400, now), null);
});
