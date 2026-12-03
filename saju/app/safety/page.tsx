import { uiCopy } from "@/lib/engine";
import { SAFETY_GROUPS } from "@/lib/safetyContacts";
import TrackView from "@/components/events/TrackView";

// /safety — 위기 안내. 자기 죽음의 구체적인 시기·장소를 말한 글이면(2026-11-30 대표님 기준) 결과·결제로 넘어가지 않고 여기만 보여 준다.
// 연락처는 대표님 문구 그대로 상황별 묶음(lib/safetyContacts.ts). 이 화면에는 결제·광고·다른 테스트 안내를 두지 않는다.
export const metadata = { robots: { index: false } };

export default function Safety() {
  const s = uiCopy().safety;
  return (
    <div className="pg" style={{ paddingTop: 32 }}>
      {/* 이벤트 기록: 위기 안내 화면이 보였을 때(이 화면은 위기 글일 때만 온다) */}
      <TrackView name="safety_screen_view" props={{ level: "urgent" }} once="safety_screen" />
      <h2>{s.urgent_title}</h2>
      <p>{s.urgent_body}</p>
      {SAFETY_GROUPS.map((g) => (
        <section key={g.title} className="safe-group">
          <h3>{g.title}</h3>
          {g.items.map((c) => {
            const external = c.href.startsWith("http");
            return (
              <a key={c.name} href={c.href} className="safe-item" {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>
                <span>
                  <b>{c.name}</b>
                  {c.note && <small>{c.note}</small>}
                </span>
                <span className="safe-act">{c.action}</span>
              </a>
            );
          })}
        </section>
      ))}
    </div>
  );
}
