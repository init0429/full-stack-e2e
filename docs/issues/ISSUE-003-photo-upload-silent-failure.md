# ISSUE-003 증명사진 S3 업로드 실패를 사용자에게 알리지 않음

- 상태: 확정, 최종 심각도: Major
- 재현 테스트: `[R-06]` tests/resilience/resilience.spec.ts (test.fail)
- 증거: docs/setup-notes.md, R-06 trace
- 심각도(초안 당시): Major. 사진 없이 원서가 진행될 수 있고, 지원자는 실패했다는 것을 알 수 없다.
- 영향 범위: user `/form` 1단계(지원자 정보), 데스크톱
- 분류: 제품 버그

## 사전 조건
- 로그인한 USER, 원서 접수 기간
- S3 PUT이 실패하는 상황. 재현할 때는 버킷 CORS를 설정하지 않았다. 운영에서는 네트워크 오류나 presigned URL 만료 같은 경우가 해당한다.

## 재현 단계
1. `/form` 1단계에서 600×800 JPEG 업로드
2. Network 탭 확인

## 기대 결과
업로드에 실패하면 오류 메시지를 보여 주고 미리보기는 표시하지 않는다. 또는 다시 올리도록 안내한다.

## 실제 결과
- `POST /api/forms/identification-picture`는 200인데, 이어지는 `OPTIONS <presigned>`가 403이고 `PUT <presigned>`는 실패한다.
- 화면에는 미리보기와 "재업로드" 버튼이 나와서 성공한 것처럼 보이고, console error도 없다.

## 원인 (코드)
- `apps/user/src/services/form/mutations.ts`의 `usePutProfileImageMutation`에 `onError`가 없다.
- `useUploadProfileMutation.onSuccess`가 PUT 결과를 기다리지 않고 `formProfileAtom`에 URL부터 저장한다.
- 전역 `QueryClient`에도 mutation 오류를 처리하는 기본값이 없다 (`services/QueryClientProvider.tsx`).

## 확인할 것 (Step 5)
- 이 상태로 다음 단계와 최종 제출까지 가는지, admin 상세에서 사진이 깨지는지, PDF 생성(`/forms/export`)이 실패하는지
- `page.route`로 S3 PUT을 실패시켜 자동으로 재현

## 증거
- `docs/setup-notes.md` 4장 (network 기록)
