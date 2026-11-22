# ISSUE-014 엑셀 내보내기: 데이터를 다 받기 전에 누르면 아무 반응이 없음

- **상태: 확정** · 심각도: **Minor** · 분류: 제품 버그(UX)
- 영향 범위: admin `/form` 추가 기능 → 엑셀 내보내기, admin `/fair/[id]` 신청자 엑셀
- 재현 테스트: `[R-05]` tests/resilience/resilience.spec.ts (test.fail)
- 발견 경위: 병렬 실행(서버 부하)일 때만 다운로드 테스트가 실패 → 단독 실행은 통과

## 원인
```ts
const { data: exportExcelData } = useExportExcelQuery(exportExcelType); // 항목을 고르면 미리 요청
const handleExportExcelButtonClick = () => {
  if (!exportExcelData) return;   // 아직 안 왔으면 조용히 무시
  ...
```

## 재현 단계
1. 관리자 로그인 → `/form` → 추가 기능 → 엑셀 → "전체 내보내기" 선택
2. `xlsx/result` 응답이 오기 전에 "내보내기" 클릭 (재현: `page.route` 로 응답 4초 지연)

## 기대 결과
다운로드가 시작되거나, 준비 중 표시 후 준비되면 다운로드

## 실제 결과
아무 일도 일어나지 않음 (로딩 표시·메시지 없음). 다시 눌러야 받아진다.
