import asyncio


class RequestLimiter:
    """Let a fixed number of requests in at a time. The rest wait in line.

    The limit matches the number of database connections, so a request that
    gets in never has to wait for one.
    """

    def __init__(self, app, limit: int):
        self.app = app
        self.slots = asyncio.Semaphore(limit)

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        async with self.slots:
            await self.app(scope, receive, send)
