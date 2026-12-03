// IndexNow 키 설정. 이 값은 비밀이 아니다 — IndexNow는 키를 공개 파일(public/<키>.txt)로 두어 "이 사이트 주인"임을 확인하는 방식이고,
// www 쪽(ssol-landing)에도 같은 키 파일이 있다. 환경 변수 INDEXNOW_KEY가 있으면 그 값을 쓴다(키를 바꿀 때는 두 사이트의 키 파일도 같이).
export const INDEXNOW_KEY_DEFAULT = "7ce312c4077776e12efcfc8288580b9e";
export const indexNowKey = () => process.env.INDEXNOW_KEY?.trim() || INDEXNOW_KEY_DEFAULT;
// 보낼 수 있는 호스트(이 두 곳에만 키 파일이 있다)
export const INDEXNOW_HOSTS = ["app.ssolwellnesshouse.com", "www.ssolwellnesshouse.com"] as const;
