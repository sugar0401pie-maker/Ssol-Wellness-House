"use client";

import Modal from "./Modal";
import { authPathFor } from "@/lib/auth/authPaths";

// 비회원이 글쓰기·댓글·따봉·신고·검색을 누를 때(화면 문구 06의 6장). 로그인하면 보던 화면으로 돌아온다(?next=).
export type LoginReason = "search" | "like" | "write" | "comment" | "report";
const FIRST_LINE: Partial<Record<LoginReason, string>> = {
  search: "게시판 안 검색은 회원만 할 수 있어요.",
  like: "따봉은 회원만 누를 수 있어요.",
};

export default function LoginPrompt({ reason, onClose }: { reason: LoginReason; onClose: () => void }) {
  const next = typeof window === "undefined" ? "/community" : window.location.pathname + window.location.search;
  return (
    <Modal title="로그인하고 함께 이야기해요" onClose={onClose}>
      <p className="text-[14px] leading-6 text-night-soft">
        {FIRST_LINE[reason] ?? "글쓰기, 댓글, 따봉, 신고, 검색은 쏘웰라 AI 회원만 할 수 있어요."}
        <br />
        지금 가입하면 3일 동안 무료로 쏘웰라 AI와 이야기할 수 있어요.
      </p>
      <div className="mt-4 grid gap-2">
        <a href={authPathFor("signin", next)} className="rounded-xl bg-night-amber py-3 text-center text-[14px] font-bold text-night-on-amber">
          로그인
        </a>
        <a href={authPathFor("signup", next)} className="rounded-xl border border-night-border py-3 text-center text-[14px] text-night-text">
          가입하기 (3일 무료)
        </a>
      </div>
    </Modal>
  );
}
