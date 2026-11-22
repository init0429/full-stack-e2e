#!/usr/bin/env python3
"""Step 2 수동 기동용 SMS(nurigo/solapi) 가짜 서버.

BE의 SendMessageService 는 nurigo SDK 로 {MESSAGE_API_DOMAIN}/messages/v4/send 를 호출한다.
가짜 키로 실제 API 를 부르면 FailedToSendException 이 나서 인증번호가 Redis 에 저장되지 않고, 회원가입을 할 수 없다.
이 서버는 "보낸 것처럼" 200 을 돌려주고, 받은 문자 내용을 콘솔과 파일에 남긴다(= 가짜 문자함).

  python3 infra/manual/sms-mock.py            # :9999 에서 대기
  MESSAGE_API_DOMAIN=http://localhost:9999    # Backend/.env 에 설정 후 BE 재시작
  tail -f infra/manual/sms-outbox.log         # 인증번호 확인

검증 범위 한계: 실제 통신사 발송, nurigo 인증/잔액 오류 처리는 검증하지 못한다.
"""
import json
import os
import sys
from datetime import datetime
from http.server import BaseHTTPRequestHandler, HTTPServer

PORT = int(os.environ.get("SMS_MOCK_PORT", "9999"))
OUTBOX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sms-outbox.log")


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length).decode("utf-8", "replace")
        try:
            body = json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            body = {"raw": raw}

        # 단건(sendOne): {"message": {...}} / 다건(send): {"messages": [...]}
        messages = body.get("messages") or ([body["message"]] if "message" in body else [])
        with open(OUTBOX, "a", encoding="utf-8") as f:
            for m in messages:
                line = f"{datetime.now().isoformat(timespec='seconds')} {self.path} to={m.get('to')} text={m.get('text')}"
                print(line, flush=True)
                f.write(line + "\n")

        first = messages[0] if messages else {}
        resp = {
            "groupId": "MOCK_GROUP",
            "to": first.get("to", ""),
            "from": first.get("from", ""),
            "type": "SMS",
            "statusMessage": "정상 접수(mock)",
            "country": "82",
            "messageId": "MOCK_MESSAGE",
            "statusCode": "2000",
            "accountId": "MOCK_ACCOUNT",
        }
        data = json.dumps(resp).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, fmt, *args):
        sys.stderr.write("[sms-mock] " + fmt % args + "\n")


if __name__ == "__main__":
    print(f"[sms-mock] listening on :{PORT}, outbox={OUTBOX}", flush=True)
    HTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
