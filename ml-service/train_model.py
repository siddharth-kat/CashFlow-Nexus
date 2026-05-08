"""
Train a Random Forest Regressor on the generated invoice history data
and persist the model to disk with joblib.

Usage:
    python generate_data.py   # run first if data/invoice_history.csv is missing
    python train_model.py
"""

import pandas as pd
import joblib
from pathlib import Path
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score

DATA_PATH = Path(__file__).parent / "data" / "invoice_history.csv"
MODEL_PATH = Path(__file__).parent / "model" / "delay_predictor.joblib"

FEATURES = ["invoice_amount", "payment_terms", "customer_avg_days_late"]
TARGET = "actual_days_late"


def train():
    df = pd.read_csv(DATA_PATH)
    print(f"Loaded {len(df)} rows from {DATA_PATH}")

    X = df[FEATURES]
    y = df[TARGET]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    model = RandomForestRegressor(
        n_estimators=150,
        max_depth=12,
        min_samples_split=5,
        random_state=42,
        n_jobs=-1,
    )
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    mae = mean_absolute_error(y_test, y_pred)
    r2 = r2_score(y_test, y_pred)
    print(f"Test MAE: {mae:.2f} days")
    print(f"Test R²:  {r2:.3f}")
    print(f"Feature importances: {dict(zip(FEATURES, model.feature_importances_.round(3)))}")

    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, MODEL_PATH)
    print(f"Model saved -> {MODEL_PATH}")


if __name__ == "__main__":
    train()
