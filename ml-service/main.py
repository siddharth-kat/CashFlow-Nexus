"""
FastAPI microservice for payment delay prediction.

Exposes POST /predict-delay that accepts invoice features and returns
the predicted number of days the payment will be late.

Integration: The Node.js backend calls this endpoint when a new invoice
is created, then stores the prediction on the Invoice MongoDB document.
"""

from pathlib import Path
from contextlib import asynccontextmanager

import joblib
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

MODEL_PATH = Path(__file__).parent / "model" / "delay_predictor.joblib"

model = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global model
    if not MODEL_PATH.exists():
        raise RuntimeError(
            f"Model not found at {MODEL_PATH}. "
            "Run `python generate_data.py && python train_model.py` first."
        )
    model = joblib.load(MODEL_PATH)
    print(f"Loaded model from {MODEL_PATH}")
    yield
    model = None


app = FastAPI(
    title="CashFlow Nexus ML Service",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Request / Response schemas ──────────────────────────────────────

class PredictionRequest(BaseModel):
    invoice_amount: float = Field(..., gt=0, description="Total invoice amount")
    payment_terms: int = Field(..., gt=0, description="Payment terms in days")
    customer_avg_days_late: float = Field(
        ..., description="Customer's historical average days late"
    )


class PredictionResponse(BaseModel):
    predicted_days_late: int
    risk_level: str  # "low" | "medium" | "high"


# ── Endpoints ───────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {"status": "ok", "service": "ml-prediction"}


@app.post("/predict-delay", response_model=PredictionResponse)
async def predict_delay(req: PredictionRequest):
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")

    features = np.array([[
        req.invoice_amount,
        req.payment_terms,
        req.customer_avg_days_late,
    ]])

    prediction = model.predict(features)[0]
    predicted_days = int(round(prediction))

    if predicted_days <= 3:
        risk = "low"
    elif predicted_days <= 14:
        risk = "medium"
    else:
        risk = "high"

    return PredictionResponse(
        predicted_days_late=predicted_days,
        risk_level=risk,
    )
