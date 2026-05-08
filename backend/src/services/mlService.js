/**
 * ML Microservice client — calls the FastAPI /predict-delay endpoint
 * and returns the predicted payment delay for a given invoice.
 *
 * The prediction is fire-and-forget: if the ML service is unavailable
 * the invoice is still created; the prediction fields stay null.
 */

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

/**
 * Predict how many days late an invoice payment will be.
 *
 * @param {Object} params
 * @param {number} params.invoiceAmount  - total invoice amount
 * @param {number} params.paymentTerms   - days until due date
 * @param {number} params.customerAvgDaysLate - customer's historical avg days late
 * @returns {Promise<{predictedDaysLate: number, riskLevel: string} | null>}
 */
export async function predictPaymentDelay({ invoiceAmount, paymentTerms, customerAvgDaysLate }) {
  try {
    const response = await fetch(`${ML_SERVICE_URL}/predict-delay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        invoice_amount: invoiceAmount,
        payment_terms: paymentTerms,
        customer_avg_days_late: customerAvgDaysLate,
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      console.warn(`ML service returned ${response.status}`);
      return null;
    }

    const data = await response.json();
    return {
      predictedDaysLate: data.predicted_days_late,
      riskLevel: data.risk_level,
    };
  } catch (err) {
    console.warn('ML prediction unavailable — skipping:', err.message);
    return null;
  }
}
