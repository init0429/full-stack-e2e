/**
 * Daum(Kakao) 우편번호 스크립트 대체 (docs/decisions/0004).
 * 외부 CDN 의 검색 UI 는 우리 서비스가 아니고, 결과 값(address/zonecode)만 우리 코드로 들어온다.
 * 그래서 같은 인터페이스(window.daum.Postcode)의 가짜 스크립트로 바꿔 "선택 결과가 원서에 반영되는지" 를 검증한다.
 * 실제 스크립트가 로드되는지는 tests/user/external.spec.ts 에서 따로 확인한다.
 */
import { Page } from '@playwright/test';

export const FAKE_ADDRESS = { address: '부산광역시 강서구 가락대로 1393', zonecode: '46708' };

const fakeScript = `
window.daum = window.daum || {};
window.daum.Postcode = function (opts) {
  this.embed = function (el) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'E2E 주소 선택';
    b.onclick = function () {
      opts.oncomplete(${JSON.stringify({ ...FAKE_ADDRESS, roadAddress: FAKE_ADDRESS.address, addressType: 'R', userSelectedType: 'R', bname: '', buildingName: '' })});
      if (opts.onclose) opts.onclose('COMPLETE_CLOSE');
    };
    el.appendChild(b);
  };
  this.open = this.embed;
};`;

export async function fakePostcode(page: Page) {
  await page.route('**/postcode.v2.js', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: fakeScript }),
  );
}
