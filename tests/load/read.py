"""A small repeatable loopback-only check for catalog and readiness endpoints."""

import json
from concurrent.futures import ThreadPoolExecutor
from time import perf_counter
from urllib.request import urlopen


def check(index: int) -> float:
    start = perf_counter()
    path = ["health", "learning-paths", "lessons/tcp-handshake", "courses"][index % 4]
    with urlopen("http://127.0.0.1:8000/api/v1/" + path, timeout=10) as response:
        if response.status != 200 or not json.load(response):
            raise RuntimeError(path)
    return (perf_counter() - start) * 1000


if __name__ == "__main__":
    with ThreadPoolExecutor(max_workers=8) as pool:
        results = sorted(pool.map(check, range(120)))
    print(
        f"{len(results)} successful requests, 8 concurrent clients, local p95 {results[113]:.1f}ms"
    )
