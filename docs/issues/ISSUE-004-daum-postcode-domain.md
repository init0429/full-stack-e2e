# ISSUE-004 주소 검색 스크립트 도메인 `t1.daumcdn.net` 종료 예정 (2026-11-30)

- 상태: 확정, 최종 심각도: Critical (기한: 2026-11-30)
- 재현 테스트: `[R-08]`은 실제 스크립트 URL이 `t1.daumcdn.net`인 것을 기록하고, `[R-07]`은 스크립트가 막히면 주소를 입력할 수 없는 것을 확인한다.
- 증거: docs/evidence/step2/daum-postcode-domain-notice.png, screenshots/postcode-blocked.png
- 심각도(초안 당시): Critical 후보. 보호자 주소는 원서 2단계 필수 입력이라, 스크립트가 뜨지 않으면 원서를 더 작성하지 못할 수 있다.
- 영향 범위: user `/form` 2단계(보호자 정보) 주소 검색
- 분류: 제품 버그(외부 의존성)

## 재현 단계
1. `/form` 2단계에서 주소 "검색" 클릭

## 실제 결과
우편번호 팝업 상단 공지: "t1.daumcdn.net 도메인 종료 안내 - 2026년 11월 30일까지 t1.kakaocdn.net으로 변경해 주세요."

## 원인 (코드)
- `react-daum-postcode@3.2.0`의 기본 스크립트 주소가 `https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js`다.
- FE는 `scriptUrl`을 넘기지 않는다 (`apps/user/src/components/form/FindAddressModal/`).

## 기대 결과
공지된 새 도메인을 써서 종료일 이후에도 주소 검색이 동작한다.

## 확인할 것
- 종료일 이후 실제로 차단되는지는 아직 확인하지 못했다 (검증일 2026-11-16).
- `page.route('**/t1.daumcdn.net/**', r => r.abort())`로 도메인을 막았을 때의 화면 동작을 재현해서 원서 진행이 막히는지 확인한다.

## 증거
- `docs/evidence/step2/daum-postcode-domain-notice.png`
