import { test } from "node:test";
import assert from "node:assert/strict";
import { isMaster } from "./master.ts";

test("마스터 계정: 카카오로 가입한 지정 이메일만", () => {
  assert.equal(isMaster({ email: "seotaiji0124@naver.com", provider: "kakao" }, ""), true);
  assert.equal(isMaster({ email: "SEOTAIJI0124@naver.com", provider: "kakao" }, ""), true);
  assert.equal(isMaster({ email: "seotaiji0124@naver.com", provider: "email" }, ""), false);
  assert.equal(isMaster({ email: "someone@naver.com", provider: "kakao" }, ""), false);
  assert.equal(isMaster({ email: "a@b.com", provider: "kakao" }, "a@b.com"), true);
  assert.equal(isMaster(null, ""), false);
});
