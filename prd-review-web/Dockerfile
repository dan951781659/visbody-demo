FROM python:3.12-slim
WORKDIR /app
COPY server.py accounts.py web_import.py package_import.py ./
COPY public ./public
COPY docs ./docs
RUN useradd --uid 10001 --create-home reviewer && mkdir /data && chown reviewer /data
USER reviewer
ENV REVIEW_HOST=0.0.0.0 REVIEW_DATA_DIR=/data PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
EXPOSE 8765
CMD ["python", "server.py"]
