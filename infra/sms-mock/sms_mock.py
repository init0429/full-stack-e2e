#!/usr/bin/env python3
"""E2E 용 SMS(nurigo/solapi) 가짜 서버.

BE 의 SendMessageService 는 nurigo SDK 로 {MESSAGE_API_DOMAIN}/messages/v4/send(단건), send-many(다건) 를 호출한다.
실제 키 없이 실제 API 를 부르면 FailedToSendException 이 나서 인증번호가 Redis 에 저장되지 않고, 회원가입을 할 수 없다.
이 서버는 "보낸 것처럼" 200 을 돌려주고, 받은 문자를 메모리 문자함에 쌓는다.

테스트가 쓰는 엔드포인트 (BE 는 쓰지 않음)
  GET    /outbox?to=01012345678   받은 문자 목록(JSON). to 생략 시 전체
  DELETE /outbox                  문자함 비우기 (리셋)
  PUT    /mode  {"fail": true, "to": "010..."}  그 번호로 가는 발송에만 500 (SMS 장애 재현, 다른 테스트에 영향 없음)
                {"fail": true}                   모든 발송에 500 (수동 확인용). {"fail": false[, "to"]} 로 복구
  GET    /health                  healthcheck

검증 범위 한계: 실제 통신사 발송, nurigo 인증·잔액 오류 처리는 검증하지 못한다 (docs/decisions/0004).
"""
import json
import os
import sys
import threading
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

PORT = int(os.environ.get("SMS_MOCK_PORT", "9999"))
LOCK = threading.Lock()
OUTBOX = []
STATE = {"fail": False, "fail_to": set()}


def _json(handler, status, payload):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(data)))
    handler.end_headers()
    handler.wfile.write(data)


class Handler(BaseHTTPRequestHandler):
    def _body(self):
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length).decode("utf-8", "replace")
        try:
            return json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            return {"raw": raw}

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/health":
            return _json(self, 200, {"status": "UP", "fail": STATE["fail"], "fail_to": sorted(STATE["fail_to"])})
        if url.path == "/outbox":
            to = parse_qs(url.query).get("to", [None])[0]
            with LOCK:
                items = [m for m in OUTBOX if to is None or m["to"] == to]
            return _json(self, 200, items)
        return _json(self, 404, {"error": "not found"})

    def do_DELETE(self):
        if urlparse(self.path).path == "/outbox":
            with LOCK:
                OUTBOX.clear()
            return _json(self, 200, {"cleared": True})
        return _json(self, 404, {"error": "not found"})

    def do_PUT(self):
        if urlparse(self.path).path == "/mode":
            body = self._body()
            fail, to = bool(body.get("fail")), body.get("to")
            with LOCK:
                if to:
                    (STATE["fail_to"].add if fail else STATE["fail_to"].discard)(to)
                else:
                    STATE["fail"] = fail
                    if not fail:
                        STATE["fail_to"].clear()
            return _json(self, 200, {"fail": STATE["fail"], "fail_to": sorted(STATE["fail_to"])})
        return _json(self, 404, {"error": "not found"})

    def do_POST(self):
        body = self._body()
        # 단건(sendOne): {"message": {...}} / 다건(send): {"messages": [...]}
        messages = body.get("messages") or ([body["message"]] if "message" in body else [])
        if STATE["fail"] or any(m.get("to") in STATE["fail_to"] for m in messages):
            return _json(self, 500, {"errorCode": "MockFailure", "errorMessage": "sms-mock fail mode"})
        now = datetime.now().isoformat(timespec="seconds")
        with LOCK:
            for m in messages:
                item = {"at": now, "path": self.path, "to": m.get("to"), "from": m.get("from"), "text": m.get("text")}
                OUTBOX.append(item)
                print(f"[sms-mock] {now} to={item['to']} text={item['text']}", flush=True)

        first = messages[0] if messages else {}
        return _json(self, 200, {
            "groupId": "MOCK_GROUP",
            "to": first.get("to", ""),
            "from": first.get("from", ""),
            "type": "SMS",
            "statusMessage": "정상 접수(mock)",
            "country": "82",
            "messageId": "MOCK_MESSAGE",
            "statusCode": "2000",
            "accountId": "MOCK_ACCOUNT",
        })

    def log_message(self, fmt, *args):
        sys.stderr.write("[sms-mock] " + fmt % args + "\n")


if __name__ == "__main__":
    print(f"[sms-mock] listening on :{PORT}", flush=True)
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
