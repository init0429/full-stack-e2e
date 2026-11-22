/**
 * Console / Network 감시의 "예상된 오류" 목록. 항목마다 사유를 적는다.
 * 여기에 없는 4xx/5xx 응답, 실패한 요청, console.error, 처리되지 않은 예외는 테스트를 실패시킨다.
 * (테스트가 일부러 만드는 오류는 각 테스트에서 guard.allow(...) 로 따로 허용)
 */
export type Rule = {
  kind: 'console' | 'pageerror' | 'requestfailed' | 'response';
  /** response: "METHOD URL" / requestfailed: "METHOD URL failure" / console·pageerror: 메시지 */
  pattern: RegExp;
  status?: number;
  reason: string;
};

export const globalAllowlist: Rule[] = [
  {
    kind: 'response',
    pattern: /^GET .*\/api\/forms\/status$/,
    status: 404,
    reason: '원서를 아직 내지 않은 지원자는 BE 가 FORM_NOT_FOUND(404)로 응답하는 설계. 거의 모든 user 화면이 호출한다',
  },
  {
    kind: 'response',
    pattern: /^GET .*\/api\/form\/draft$/,
    status: 404,
    reason: '임시 저장한 원서 초안이 없으면 404 (설계). /form 진입 시 호출',
  },
  {
    kind: 'console',
    pattern: /^Failed to load resource: the server responded with a status of (404|401|403|429|400|409)/,
    reason: 'Chromium 이 4xx 응답마다 자동으로 찍는 메시지. 실제 응답은 response 규칙으로 따로 판정한다',
  },
  {
    kind: 'requestfailed',
    pattern: /^GET .*[?&]_rsc=\S+ net::ERR_ABORTED$/,
    reason: 'Next.js <Link> 의 RSC prefetch 요청이 페이지 이동/로그인 후 location.replace 로 취소된 것. 사용자 영향 없음',
  },
];
