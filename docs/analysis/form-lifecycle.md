# 원서 생애주기

> 기준: Backend `domain/form/domain/Form.java`, `type/FormStatus`, `application/form/*UseCase`, `infrastructure/scheduler`
> Frontend `apps/user/src/types/form/client.ts`(FormStep), `components/common/FormWrapper/FormStatusManager`

## 1. BE 상태 (FormStatus 11개)

| 상태 | 뜻 | 들어오는 경로 |
|---|---|---|
| `SUBMITTED` | 초안 제출됨 | USER 제출 / 반려 후 수정 |
| `FINAL_SUBMITTED` | 서류 PDF 와 함께 최종 제출 | USER 최종 제출 |
| `APPROVED` | 승인 | ADMIN |
| `REJECTED` | 반려 | ADMIN |
| `RECEIVED` | 확인 중 (admin 화면 표기) | ADMIN |
| `FIRST_PASSED` / `FIRST_FAILED` | 1차 합격 / 불합격 | **스케줄러** (1차 선발 시각) |
| `NO_SHOW` | 2차 불참 | ADMIN 2차 점수 업로드 |
| `PASSED` / `FAILED` | 최종 합격 / 불합격 | ADMIN 2차 선발(자동) 또는 개별 지정 |
| `ENTERED` | 입학 등록 완료 | USER |

## 2. 전이도

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED: USER POST /forms<br/>(기간, 1인 1원서)
    SUBMITTED --> FINAL_SUBMITTED: USER PATCH /forms<br/>(기간, 서류 PDF 업로드 후)
    REJECTED --> FINAL_SUBMITTED: USER PATCH /forms (기간)
    REJECTED --> SUBMITTED: USER PUT /forms (기간, 수정)

    FINAL_SUBMITTED --> APPROVED: ADMIN approve
    FINAL_SUBMITTED --> REJECTED: ADMIN reject
    FINAL_SUBMITTED --> RECEIVED: ADMIN receive
    RECEIVED --> APPROVED: ADMIN approve
    RECEIVED --> REJECTED: ADMIN reject

    APPROVED --> FIRST_PASSED: 스케줄러 @ selectFirstPassAt
    APPROVED --> FIRST_FAILED: 스케줄러 @ selectFirstPassAt

    FIRST_PASSED --> NO_SHOW: ADMIN PATCH second-round/score (불참)
    FIRST_PASSED --> PASSED: ADMIN second-round/select 또는 /result
    FIRST_PASSED --> FAILED: ADMIN second-round/select 또는 /result
    PASSED --> ENTERED: USER PATCH /forms/enter (입학 등록)
```

> 위 그림은 **의도된 흐름**이다. 실제 코드는 아래 표처럼 더 느슨하다.

## 3. 전이별 조건 (코드 기준)

| 전이 | 누가 / API | 상태 검증 | 기간 검증 | 비고 |
|---|---|---|---|---|
| → SUBMITTED | USER `POST /forms` | 원서가 이미 있으면 거부 | 원서 접수 기간 (`@ValidateApplicationFormPeriod`) | 점수 계산, 수험번호 부여 |
| → FINAL_SUBMITTED | USER `PATCH /forms` | `SUBMITTED` 또는 `REJECTED` 만 | 원서 접수 기간 | FE 는 서류 업로드 성공 후 호출 |
| REJECTED → SUBMITTED | USER `PUT /forms` | `REJECTED` 만 | 원서 접수 기간 | `Form.update()` 가 상태를 SUBMITTED 로 되돌림 |
| → APPROVED / REJECTED / RECEIVED | ADMIN `PATCH /admin/forms/{id}/approve·reject·receive` | **없음** | 없음 | `ApproveFormUseCase` 는 `form.approve()` 만 호출 → 1차 결과가 나온 원서도 다시 APPROVED 로 바꿀 수 있는지 확인 필요 |
| APPROVED → FIRST_PASSED / FIRST_FAILED | 스케줄러 → `SelectFirstPassUseCase` | `APPROVED` 만 대상 | `selectFirstPassAt` 1회 실행 (지난 시각이면 건너뜀) | 특별전형 정원 미달 시 일반전형으로 전환(`changedToRegular`), 부산 외 지역 비율 |
| FIRST_PASSED → NO_SHOW | ADMIN `PATCH /admin/forms/second-round/score` (xlsx) | `FIRST_PASSED` 대상 | 없음 | |
| FIRST_PASSED → PASSED / FAILED | ADMIN `PATCH /admin/forms/second-round/select` | `FIRST_PASSED` 대상, 총점 없는 원서 있으면 실패 | 없음 | 자동 선발 |
| → PASSED / FAILED | ADMIN `PATCH /admin/forms/second-round/result` | **없음** (요청 id 수만 확인) | 없음 | 개별 지정 |
| PASSED → ENTERED | USER `PATCH /forms/enter` | `PASSED` 또는 이미 `ENTERED` | 없음 (FE 가드만: 입학 등록 기간) | |

## 4. 테스트로 확인할 위험 지점
1. **1차 선발 시각에 `APPROVED` 가 아닌 원서는 결과가 정해지지 않는다.** `FINAL_SUBMITTED`·`RECEIVED` 로 남은 원서는 FIRST_PASSED 도 FIRST_FAILED 도 아님 → 결과 화면에서 어떻게 보이는가 (불합격 처리? 오류?)
2. **관리자 상태 변경에 이전 상태 검증 없음** → 1차 합격 후 approve/reject 를 누르면 결과가 덮어써지는가. admin 화면이 버튼을 막는지 + API 직접 호출
3. **결과 API 에 발표 시각 검증 없음** → 상태가 바뀌는 순간(선발 시각) 부터 `/forms/status`, `/forms/result/first` 로 결과 노출 (DRAFT-011, 재현 완료)
4. 개별 합/불 지정(`second-round/result`)이 `FIRST_FAILED` 원서를 PASSED 로 바꿀 수 있는가
5. 반려 → 수정(`PUT`) 은 SUBMITTED 로 돌아감 → 다시 최종 제출해야 함. FE 가 이 흐름을 안내하는가

## 5. FE 단계(FormStep) 와 BE 상태의 관계

FE 의 10단계는 **화면 진행 상태**(`formStepAtom`, 브라우저 메모리)이고 BE 상태와 다른 개념이다.

| FE 단계 | 의미 | BE 에 저장되는 시점 |
|---|---|---|
| 지원자정보 ~ 자기소개서 (6) | 입력 화면 | 단계 이동 시(`utils/formStep.ts`)와 성적 하위 탭 이동 시 `POST /form/draft` → **Redis `formDraft`(전화번호 키, TTL 7일)**. DB 원서와 별개 |
| 초안작성완료 | 제출 직전 확인 | - |
| 초안제출완료 | `POST /forms` 성공 | `SUBMITTED` |
| 최종제출 | 서류 업로드 화면 | - |
| 최종제출완료 | `PATCH /forms` 성공 | `FINAL_SUBMITTED` |

`FormStatusManager` 가 `/forms/status` 를 보고 단계를 맞춘다.

| BE 상태 | FE 단계 |
|---|---|
| `SUBMITTED` | 초안제출완료 |
| `FINAL_SUBMITTED`, `APPROVED`, `RECEIVED` | 최종제출완료 |
| `REJECTED` | 지원자정보 (수정) |
| 원서 없음 (404) | 초기값 지원자정보, 초안이 있으면 불러옴 |
| **그 외 6개** (`FIRST_*`, `NO_SHOW`, `PASSED`, `FAILED`, `ENTERED`) | **매핑 없음 → 초기값 '지원자정보' 로 남을 가능성.** `/form` 은 `bypassPeriod` 로 기간 가드도 꺼져 있어 진입 가능 → 확인 필요 |

## 6. 테스트 데이터 준비 방법 (Step 3 시드 설계 입력)
| 만들고 싶은 상태 | UI 로 | 빠른 방법 |
|---|---|---|
| SUBMITTED / FINAL_SUBMITTED | 10단계 작성 (수 분) | `POST /forms`, `PATCH /forms` 를 API 로 (S3 업로드 필요한 단계 주의) |
| APPROVED / REJECTED / RECEIVED | admin 상세 | ADMIN API |
| FIRST_PASSED / FIRST_FAILED | 일정 변경 후 선발 시각까지 대기 | ① `PUT /admin/schedules/current` 로 선발 시각을 몇 초 뒤로 → 대기 ② SQL 로 status 직접 수정 (선발 로직은 검증 못 함) |
| PASSED / FAILED / NO_SHOW | 2차 점수 xlsx 업로드 → 선발 | ADMIN API 또는 SQL |
| ENTERED | 입학 등록 화면 | `PATCH /forms/enter` |
