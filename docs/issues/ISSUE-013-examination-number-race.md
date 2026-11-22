# ISSUE-013 동시에 원서를 제출하면 일부가 409로 실패 (수험번호 부여 경쟁 조건)

- 상태: 확정, 심각도: Major, 분류: 제품 버그(동시성)
- 영향 범위: `POST /forms` (원서 초안 제출). 접수 마감 직전처럼 제출이 몰릴 때
- 재현 테스트: `[A-FORM-01] 동시 원서 제출 5건` tests/api/validation.spec.ts (test.fail)
- 발견 경위: 관리자 테스트 4개가 병렬로 전제 조건(원서 제출)을 만들다가 3개가 `409 CONFLICT`로 실패했다.

## 원인 (BE 로그 + 코드)
```
ERROR: duplicate key value violates unique constraint "tbl_form_examination_number_key"
```
`AssignExaminationNumberService.getNextExaminationNumber()`:
```java
return formRepository.findAllExaminationNumber().stream()
        .filter(num -> num >= startNumber && num <= startNumber + 1000)
        .max(Long::compareTo).orElse(startNumber) + 1;
```
- "현재 최댓값 + 1"을 잠금 없이 계산한다. 동시에 들어온 요청이 같은 번호를 받고, unique 제약을 어겨 409가 난다.
- 제출할 때마다 모든 수험번호를 읽어 오므로 원서가 많을수록 느려진다.

## 재현 단계
1. 접수 기간에 지원자 5명 가입·로그인
2. 5명이 동시에 `POST /forms` (유효한 원서)

## 기대 결과
5건 모두 201이고, 수험번호 1001~1005가 겹치지 않게 부여된다.

## 실제 결과
일부가 `409 {"code":"CONFLICT","message":"요청을 처리할 수 없습니다. 입력값을 확인해 주세요."}`
- 지원자는 입력값이 잘못됐다고 오해할 만한 메시지를 받고, 다시 제출해야 한다.

## 테스트 쪽 우회
전제 조건을 만드는 helper(`applicantWithForm`)만 409일 때 재시도한다. 버그 자체는 위 테스트가 계속 검증한다.
