FROM python:3.14-slim
WORKDIR /app
ENV PYTHONPATH=/app/apps/api PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY apps/api/requirements.txt ./
RUN python -m pip install --no-cache-dir -r requirements.txt && useradd --create-home --uid 10001 academy && mkdir -p /app/mail && chown academy:academy /app/mail
COPY apps/api apps/api
COPY alembic.ini ./
COPY database database
COPY content content
USER academy
EXPOSE 8000
CMD ["python","-m","uvicorn","nx.main:app","--host","0.0.0.0","--port","8000","--no-proxy-headers"]
