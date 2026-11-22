# ISSUE-004 주소 검색 스크립트 도메인 `t1.daumcdn.net` 종료 예정 (2026-11-30)

- **상태: 확정** · 최종 심각도: **Critical (기한: 2026-11-30)**
- 재현 테스트: `[R-08]` 실제 스크립트 URL 이 `t1.daumcdn.net` 임을 기록, `[R-07]` 스크립트가 막히면 주소 입력 불가
- 증거: docs/evidence/step2/daum-postcode-domain-notice.png, screenshots/postcode-blocked.png
- 심각도(초안 당시): Critical 후보 — 보호자 주소는 원서 2단계 필수 입력. 스크립트가 안 뜨면 원서 작성 진행 불가 가능성
- 영향 범위: user `/form` 2단계(보호자 정보) 주소 검색
- 분류: 제품 버그(외부 의존성)

## 재현 단계
1. `/form` 2단계 → 주소 "검색" 클릭

## 실제 결과
우편번호 팝업 상단 공지: "t1.daumcdn.net 도메인 종료 안내 - 2026년 11월 30일까지 t1.kakaocdn.net으로 변경해 주세요."

## 원인 (코드)
- `react-daum-postcode@3.2.0` 의 기본 스크립트 주소가 `https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js`
- FE 는 `scriptUrl` 을 넘기지 않음 (`apps/user/src/components/form/FindAddressModal/`)

## 기대 결과
공지된 새 도메인을 사용해 종료일 이후에도 주소 검색이 동작한다.

## 확인할 것
- 종료일 이후 실제로 차단되는지는 아직 미확인 (검증일 2026-11-16)
- `page.route('**/t1.daumcdn.net/**', r => r.abort())` 로 도메인 차단 시 화면 동작 재현 → 원서 진행이 막히는지 확인

## 증거
- `docs/evidence/step2/daum-postcode-domain-notice.png`
