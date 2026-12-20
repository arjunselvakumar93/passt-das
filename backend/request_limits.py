from collections import deque

from starlette.responses import JSONResponse


class RequestLimits:
    """Bound posted bodies before multipart parsing and prevent response caching."""

    def __init__(self, app, max_body_bytes):
        self.app = app
        self.max_body_bytes = max_body_bytes

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_private(message):
            if message["type"] == "http.response.start":
                headers = message.setdefault("headers", [])
                if scope["path"] in ("/analyze", "/report"):
                    headers.append((b"cache-control", b"no-store"))
                headers.append((b"x-content-type-options", b"nosniff"))
            await send(message)

        if scope["method"] == "POST":
            size = 0
            chunks = deque()
            while True:
                message = await receive()
                if message["type"] == "http.disconnect":
                    return
                chunk = message.get("body", b"")
                size += len(chunk)
                if size > self.max_body_bytes:
                    response = JSONResponse(
                        {"detail": "Request too large. Upload a resume under 5 MB."},
                        status_code=413,
                    )
                    await response(scope, receive, send_private)
                    return
                chunks.append(chunk)
                if not message.get("more_body", False):
                    break

            async def receive_body():
                if chunks:
                    body = chunks.popleft()
                    return {"type": "http.request", "body": body, "more_body": bool(chunks)}
                return await receive()

            await self.app(scope, receive_body, send_private)
        else:
            await self.app(scope, receive, send_private)
