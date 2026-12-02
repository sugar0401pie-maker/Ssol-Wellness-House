import { json, requireMember } from "@/lib/community/http";
import { searchPosts } from "@/lib/community/read";
import { pageNo, pageSize } from "@/lib/community/rules";

// 게시판 안 검색 — 로그인 회원만(기획서 4.1). 검색 결과 화면은 robots로 막혀 있다.
export const runtime = "nodejs";

export async function GET(req: Request) {
  const m = await requireMember(req);
  if (!m.ok) return m.res;
  const u = new URL(req.url);
  const s = u.searchParams.get("scope");
  const scope = s === "title" || s === "topic" ? s : "all";
  const data = await searchPosts({ scope, q: u.searchParams.get("q") ?? "", page: pageNo(u.searchParams.get("page")), size: pageSize(u.searchParams.get("size")) });
  return json(data);
}
