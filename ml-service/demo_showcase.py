"""
Demo showcase: Run diverse customer profiles through the trained model
and generate a report showing which customers the model APPROVES vs WARNS about.

Outputs:
  - data/demo_results.csv (full dataset)
  - Console table with color-coded risk levels

Usage:
    python demo_showcase.py
"""

import joblib
import pandas as pd
import numpy as np
from pathlib import Path

MODEL_PATH = Path(__file__).parent / "model" / "delay_predictor.joblib"
OUTPUT_PATH = Path(__file__).parent / "data" / "demo_results.csv"

# 20 realistic customer profiles across different risk levels
DEMO_CUSTOMERS = [
    # ── LOW RISK (Reliable payers) ──────────────────────────────
    {"customer_name": "TrustCorp Pvt Ltd",       "invoice_amount": 12000,  "payment_terms": 30, "customer_avg_days_late": -2.0},
    {"customer_name": "QuickPay Solutions",       "invoice_amount": 8500,   "payment_terms": 15, "customer_avg_days_late": 0.5},
    {"customer_name": "Reliable Industries",      "invoice_amount": 25000,  "payment_terms": 30, "customer_avg_days_late": 1.0},
    {"customer_name": "FastTrack Logistics",      "invoice_amount": 5000,   "payment_terms": 15, "customer_avg_days_late": -1.5},
    {"customer_name": "Prime Electronics",        "invoice_amount": 18000,  "payment_terms": 30, "customer_avg_days_late": 2.0},
    {"customer_name": "SteadyBuild Constructions","invoice_amount": 9500,   "payment_terms": 30, "customer_avg_days_late": 0.0},
    {"customer_name": "NovaTech Services",        "invoice_amount": 15000,  "payment_terms": 15, "customer_avg_days_late": 1.5},

    # ── MEDIUM RISK (Occasionally late) ─────────────────────────
    {"customer_name": "DelayedGoods Trading",     "invoice_amount": 45000,  "payment_terms": 45, "customer_avg_days_late": 8.0},
    {"customer_name": "MidRange Supplies",        "invoice_amount": 32000,  "payment_terms": 30, "customer_avg_days_late": 10.5},
    {"customer_name": "Average Enterprises",      "invoice_amount": 60000,  "payment_terms": 45, "customer_avg_days_late": 6.0},
    {"customer_name": "SoSo Retailers",           "invoice_amount": 28000,  "payment_terms": 30, "customer_avg_days_late": 12.0},
    {"customer_name": "Borderline Corp",          "invoice_amount": 50000,  "payment_terms": 60, "customer_avg_days_late": 5.0},
    {"customer_name": "FiftyFifty Ltd",           "invoice_amount": 75000,  "payment_terms": 45, "customer_avg_days_late": 7.5},

    # ── HIGH RISK (Chronic late payers) ─────────────────────────
    {"customer_name": "SlowPay Distributors",     "invoice_amount": 120000, "payment_terms": 60, "customer_avg_days_late": 25.0},
    {"customer_name": "AlwaysLate Industries",    "invoice_amount": 95000,  "payment_terms": 45, "customer_avg_days_late": 30.0},
    {"customer_name": "RiskyCo International",    "invoice_amount": 200000, "payment_terms": 60, "customer_avg_days_late": 35.0},
    {"customer_name": "Defaulter Enterprises",    "invoice_amount": 180000, "payment_terms": 60, "customer_avg_days_late": 40.0},
    {"customer_name": "RedFlag Trading Co",       "invoice_amount": 150000, "payment_terms": 45, "customer_avg_days_late": 28.0},
    {"customer_name": "LastMinute Pvt Ltd",       "invoice_amount": 85000,  "payment_terms": 30, "customer_avg_days_late": 22.0},
    {"customer_name": "ChronicDelay Corp",        "invoice_amount": 300000, "payment_terms": 60, "customer_avg_days_late": 45.0},
]


def classify_risk(days_late):
    if days_late <= 3:
        return "LOW"
    elif days_late <= 14:
        return "MEDIUM"
    else:
        return "HIGH"


def get_decision(days_late):
    if days_late <= 3:
        return "APPROVED"
    elif days_late <= 14:
        return "REVIEW"
    else:
        return "WARNING"


def get_recommendation(days_late, risk):
    if risk == "LOW":
        return "Safe to extend standard credit terms"
    elif risk == "MEDIUM":
        return "Consider shorter payment terms or partial advance"
    else:
        return "Require advance payment or reduce credit limit"


def main():
    model = joblib.load(MODEL_PATH)
    print(f"Model loaded from {MODEL_PATH}\n")

    results = []
    for customer in DEMO_CUSTOMERS:
        features = np.array([[
            customer["invoice_amount"],
            customer["payment_terms"],
            customer["customer_avg_days_late"],
        ]])
        predicted_days = int(round(model.predict(features)[0]))
        risk = classify_risk(predicted_days)
        decision = get_decision(predicted_days)
        recommendation = get_recommendation(predicted_days, risk)

        results.append({
            "Customer": customer["customer_name"],
            "Invoice Amount (₹)": f"{customer['invoice_amount']:,.0f}",
            "Payment Terms (days)": customer["payment_terms"],
            "Avg Days Late (history)": customer["customer_avg_days_late"],
            "Predicted Days Late": predicted_days,
            "Risk Level": risk,
            "Decision": decision,
            "Recommendation": recommendation,
        })

    df = pd.DataFrame(results)

    # Save to CSV
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUTPUT_PATH, index=False)
    print(f"Results saved to {OUTPUT_PATH}\n")

    # ── Print formatted console report ──────────────────────────
    RISK_COLORS = {"LOW": "\033[92m", "MEDIUM": "\033[93m", "HIGH": "\033[91m"}
    DECISION_ICONS = {"APPROVED": "[OK]", "REVIEW": "[!!]", "WARNING": "[XX]"}
    RESET = "\033[0m"

    print("=" * 100)
    print(f"{'CASHFLOW NEXUS - SMART CREDIT RISK REPORT':^100}")
    print("=" * 100)

    print(f"\n{'Customer':<28} {'Amount':>12} {'Terms':>6} {'Hist':>6} {'Pred':>6} {'Risk':<8} {'Decision':<10}")
    print("-" * 100)

    approved = 0
    review = 0
    warned = 0

    for r in results:
        risk = r["Risk Level"]
        decision = r["Decision"]
        color = RISK_COLORS.get(risk, "")
        icon = DECISION_ICONS.get(decision, "")

        print(
            f"{r['Customer']:<28} "
            f"{r['Invoice Amount (₹)']:>12} "
            f"{r['Payment Terms (days)']:>6} "
            f"{r['Avg Days Late (history)']:>6} "
            f"{r['Predicted Days Late']:>6} "
            f"{color}{risk:<8}{RESET} "
            f"{icon} {decision:<10}"
        )

        if decision == "APPROVED":
            approved += 1
        elif decision == "REVIEW":
            review += 1
        else:
            warned += 1

    print("-" * 100)

    # ── Summary ─────────────────────────────────────────────────
    print(f"\n{'SUMMARY':^100}")
    print(f"{'-' * 40:^100}")
    print(f"\033[92m  [OK] APPROVED : {approved} customers -- Safe to do business, standard terms\033[0m")
    print(f"\033[93m  [!!] REVIEW  : {review} customers -- Proceed with caution, shorter terms recommended\033[0m")
    print(f"\033[91m  [XX] WARNING : {warned} customers -- High risk, require advance payment\033[0m")
    print(f"\n  Total customers analyzed: {len(results)}")
    print("=" * 100)


if __name__ == "__main__":
    main()
