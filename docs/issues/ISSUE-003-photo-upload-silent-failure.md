# ISSUE-003 증명사진 S3 업로드 실패를 사용자에게 알리지 않음

- **상태: 확정** · 최종 심각도: **Major**
- 재현 테스트: `[R-06]` tests/resilience/resilience.spec.ts (test.fail)
- 증거: docs/setup-notes.md, R-06 trace
- 심각도(초안 당시): Major — 사진 없이 원서가 진행될 수 있고, 지원자는 실패를 알 수 없음
- 영향 범위: user `/form` 1단계(지원자 정보), 데스크톱
- 분류: 제품 버그

## 사전 조건
- 로그인한 USER, 원서 접수 기간
- S3 PUT 이 실패하는 상황 (재현에서는 버킷 CORS 미설정. 운영에서는 네트워크 오류, presigned URL 만료 등)

## 재현 단계
1. `/form` 1단계에서 600×800 JPEG 업로드
2. Network 탭 확인

## 기대 결과
업로드 실패 시 오류 메시지를 보여 주고 미리보기를 표시하지 않는다(또는 재시도 유도).

## 실제 결과
- `POST /api/forms/identification-picture` 200 → `OPTIONS <presigned>` **403**, `PUT <presigned>` 실패
- 화면에는 미리보기와 "재업로드" 버튼이 표시되어 **성공한 것처럼 보임**, console error 없음

## 원인 (코드)
- `apps/user/src/services/form/mutations.ts` `usePutProfileImageMutation` 에 `onError` 없음
- `useUploadProfileMutation.onSuccess` 가 PUT 결과를 기다리지 않고 `formProfileAtom` 에 URL 을 먼저 저장
- 전역 `QueryClient` 에도 mutation 오류 기본 처리 없음 (`services/QueryClientProvider.tsx`)

## 확인할 것 (Step 5)
- 이 상태로 다음 단계·최종 제출까지 가는지, admin 상세에서 사진이 깨지는지, PDF 생성(`/forms/export`)이 실패하는지
- `page.route` 로 S3 PUT 을 실패시켜 자동 재현

## 증거
- `docs/setup-notes.md` 4장 (network 기록)
