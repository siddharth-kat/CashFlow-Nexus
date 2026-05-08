"""
Generate 1,000 rows of mock historical invoice data for payment delay prediction.

Features:
  - invoice_amount: Total invoice amount in INR
  - payment_terms: Contractual payment terms in days (e.g. 15, 30, 45, 60)
  - customer_avg_days_late: Historical average days this customer pays late

Target:
  - actual_days_late: How many days late the invoice was actually paid
    (0 = on time, negative = early, positive = late)
"""

import numpy as np
import pandas as pd
from pathlib import Path

SEED = 42
NUM_ROWS = 1000
OUTPUT_PATH = Path(__file__).parent / "data" / "invoice_history.csv"


def generate() -> pd.DataFrame:
    rng = np.random.default_rng(SEED)

    invoice_amount = rng.lognormal(mean=9.5, sigma=1.2, size=NUM_ROWS).round(2)
    payment_terms = rng.choice([15, 30, 45, 60], size=NUM_ROWS, p=[0.1, 0.5, 0.25, 0.15])
    customer_avg_days_late = rng.normal(loc=8, scale=12, size=NUM_ROWS).clip(-10, 60).round(1)

    # Simulate actual_days_late with a realistic relationship:
    #   - Higher amounts tend to be paid later
    #   - Longer payment terms correlate with later payment
    #   - Customers with history of late payments stay late
    noise = rng.normal(0, 5, size=NUM_ROWS)
    actual_days_late = (
        0.3 * customer_avg_days_late
        + 0.0001 * invoice_amount
        + 0.08 * payment_terms
        + noise
    ).round(0).astype(int)

    df = pd.DataFrame({
        "invoice_amount": invoice_amount,
        "payment_terms": payment_terms,
        "customer_avg_days_late": customer_avg_days_late,
        "actual_days_late": actual_days_late,
    })

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUTPUT_PATH, index=False)
    print(f"Generated {len(df)} rows -> {OUTPUT_PATH}")
    print(df.describe().round(2))
    return df


if __name__ == "__main__":
    generate()
