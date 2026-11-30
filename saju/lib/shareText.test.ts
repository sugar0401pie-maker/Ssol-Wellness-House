import { test } from "node:test";
import assert from "node:assert/strict";
import { priceAt } from "./pricing.ts";
import { shareMessage } from "./shareText.ts";

const P = { list_price: 1990, sale_price: 990, sale_badge: "오픈 기념 할인가", sale_until: "2027-01-31T23:59:59+09:00" };
const FB = { title: "2027년 내게 가장 중요한 살은 '현침'", description: "옛 문구" };

test("할인 중: 가격 문구, 할인율은 정가에서 계산(1,990 → 990 = 50%)", () => {
  const m = shareMessage(priceAt(P, new Date("2027-01-31T23:00:00+09:00")), FB);
  assert.equal(m.title, "2027 사주풀이 단돈 990원..!");
  assert.equal(m.description, "공유받은 링크로 나도 사주보면\n50% 할인가격 990원에 신년운세 볼 수 있어요!");
});

test("할인이 끝나면 예전 문구", () => {
  assert.deepEqual(shareMessage(priceAt(P, new Date("2027-02-01T00:00:00+09:00")), FB), FB);
});
