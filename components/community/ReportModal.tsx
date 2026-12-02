"use client";

import { useState } from "react";
import Modal from "./Modal";
import { communityFetch } from "./api";
import { REPORT_LABELS, REPORT_REASONS, type ReportReason } from "@/lib/community/rules";

// 신고 팝업(화면 문구 06의 5장). 사유 6개, 기타는 직접 입력(300자).
export default function ReportModal({ kind, targetId, onClose, onDone, onLogin }: { kind: "post" | "comment"; targetId: string; onClose: () => void; onDone: (msg: string) => void; onLogin: () => void }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit() {
    if (!reason || busy) return;
    if (reason === "other" && !detail.trim()) { setErr("어떤 점이 문제인지 적어 주세요."); return; }
    setBusy(true);
    setErr("");
    const res = await communityFetch("/api/community/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetKind: kind, targetId, reason, detail }) });
    setBusy(false);
    if (res.status === 401) { onLogin(); return; }
    const body = (await res.json().catch(() => ({}))) as { error?: string; already?: boolean };
    if (!res.ok) { setErr(body.error ?? "신고를 접수하지 못했어요."); return; }
    onDone(body.already ? `이미 신고한 ${kind === "post" ? "글" : "댓글"}이에요. 운영진이 확인하고 있어요.` : "신고가 접수되었어요. 운영진이 확인할게요.");
  }

  return (
    <Modal title="신고 사유를 골라 주세요" onClose={onClose}>
      <div className="grid gap-2">
        {REPORT_REASONS.map((r) => (
          <label key={r} className="flex items-center gap-2 text-[14px] text-night-text">
            <input type="radio" name="report" checked={reason === r} onChange={() => setReason(r)} />
            {REPORT_LABELS[r]}
          </label>
        ))}
      </div>
      {reason === "other" && (
        <textarea value={detail} onChange={(e) => setDetail(e.target.value.slice(0, 300))} placeholder="어떤 점이 문제인지 적어 주세요 (300자까지)" rows={3} className="mt-3 w-full rounded-lg border border-night-border bg-night-input p-2 text-[14px]" />
      )}
      {err && <p className="mt-2 text-[13px] text-night-error">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-[14px] text-night-sub">
          취소
        </button>
        <button type="button" disabled={!reason || busy} onClick={submit} className="rounded-lg bg-night-amber px-4 py-2 text-[14px] font-bold text-night-on-amber disabled:opacity-50">
          신고하기
        </button>
      </div>
    </Modal>
  );
}
