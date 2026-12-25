FROM python:3.11-slim
WORKDIR /app
COPY ml/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && useradd -m trainer && mkdir /data && chown trainer /data
COPY ml/ ./
COPY web/data/ /catalog/
USER trainer
ENV ML_DATA_DIR=/data CATALOG_DIR=/catalog HOST=0.0.0.0 PORT=8731 PYTHONDONTWRITEBYTECODE=1
CMD ["python","-m","marathon_ml","serve"]
