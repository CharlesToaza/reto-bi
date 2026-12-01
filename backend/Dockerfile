FROM python:3.12-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
EXPOSE 8000
# DATABASE_URL llega por variable de entorno (docker-compose); nunca se incluye en la imagen
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
