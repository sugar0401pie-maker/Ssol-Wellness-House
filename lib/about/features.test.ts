import { test } from "node:test";
import assert from "node:assert/strict";
import { featurePage, featurePages, koreanDate } from "./features.ts";
import { PUBLIC_PATHS, PRIVATE_PATHS } from "../seo/paths.ts";
import { LANTERN_DEFAULT_END } from "../lantern/config.ts";

const isBlocked = (path: string) => PRIVATE_PATHS.some((p) => (p.endsWith("/") ? path.startsWith(p) : path === p || path.startsWith(`${p}/`)));

test("기능 소개 주소는 사이트맵에 있고 robots가 막지 않으며, 실제 화면 주소는 막혀 있다", () => {
  for (const f of featurePages()) {
    assert.ok((PUBLIC_PATHS as readonly string[]).includes(f.path), f.path);
    assert.equal(isBlocked(f.path), false, f.path);
    assert.equal(isBlocked(f.appPath), true, f.appPath);
  }
});

test("화면에 이미 있는 대표님 문구를 그대로 쓴다", () => {
  assert.equal(featurePage("challenge").tagline, "갓생러가 별 거 있나요? 나와의 약속 3일만 지켜도 당신은 갓생러~!");
  assert.equal(featurePage("soundbath").tagline, "작은 소리에 귀를 기울여보세요. 잠시만 나를 위한 시간을 가져보는 거예요.");
});

test("풍등 끝나는 날은 설정 값에서 온다", () => {
  assert.match(featurePage("lantern").lead, new RegExp(koreanDate(LANTERN_DEFAULT_END)));
  assert.match(featurePage("lantern", "2027-01-05").description, /2027년 1월 5일까지/);
});

test("소개 글에 퍼센트·진단·치료 약속이 없다", () => {
  const s = JSON.stringify(featurePages());
  assert.doesNotMatch(s, /%|진단|치료|효과가 있|보장/);
});
