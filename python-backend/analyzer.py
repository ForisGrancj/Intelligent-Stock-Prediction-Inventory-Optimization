import os
import math
import json
from datetime import datetime, timedelta
import google.generativeai as genai
from pydantic import BaseModel, Field
from typing import List, Optional

# Define the models for incoming data validation
class ProductItem(BaseModel):
    id: int
    name: str
    sku: str
    category: str
    price: float
    stock_level: int
    reorder_level: int
    unit: str

class SalesRecord(BaseModel):
    product_id: int
    sale_date: str
    quantity: int
    price_per_unit: float

class AnalysisRequest(BaseModel):
    products: List[ProductItem]
    sales_history: List[SalesRecord]

# Heuristic Fallback Analysis
def run_heuristic_analysis(products: List[ProductItem], sales_history: List[SalesRecord]) -> dict:
    """
    Computes a deterministic, statistical inventory analysis.
    This serves as a high-quality fallback when the Gemini API Key is not set.
    """
    # Calculate daily sales velocity per product
    # Group sales by product_id
    sales_by_product = {}
    for record in sales_history:
        sales_by_product.setdefault(record.product_id, []).append(record)

    # Let's find the time range of sales history to calculate velocity
    if sales_history:
        dates = [datetime.fromisoformat(r.sale_date.replace("Z", "")) for r in sales_history]
        min_date, max_date = min(dates), max(dates)
        days_span = max((max_date - min_date).days, 1)
    else:
        days_span = 30 # Default to 30 days if no history

    predictions = []
    high_risk_items = []
    medium_risk_items = []
    slow_moving_items = []
    reorder_recommendations = []

    for prod in products:
        prod_sales = sales_by_product.get(prod.id, [])
        total_qty = sum(r.quantity for r in prod_sales)
        daily_velocity = round(total_qty / days_span, 2)
        
        # Calculate remaining days
        if daily_velocity > 0:
            days_remaining = round(prod.stock_level / daily_velocity, 1)
        else:
            days_remaining = 999.0 # Effectively infinite stock

        # Determine risk level
        # High risk: Stockout in <= 7 days or stock already below reorder level with active sales
        if days_remaining <= 7 or (prod.stock_level <= prod.reorder_level and daily_velocity > 0):
            risk_level = "HIGH"
            high_risk_items.append(prod)
        elif days_remaining <= 21:
            risk_level = "MEDIUM"
            medium_risk_items.append(prod)
        else:
            risk_level = "LOW"
            if daily_velocity < 0.05: # Very low sales
                slow_moving_items.append(prod)

        # Reorder recommendation
        recommended_reorder_qty = 0
        if risk_level in ("HIGH", "MEDIUM") or prod.stock_level <= prod.reorder_level:
            # Reorder enough for 30 days of sales, minimum of 2x the reorder level or 20 units
            target_stock = max(math.ceil(daily_velocity * 30), prod.reorder_level * 2, 20)
            recommended_reorder_qty = max(target_stock - prod.stock_level, 0)
            if recommended_reorder_qty > 0:
                reorder_recommendations.append({
                    "name": prod.name,
                    "sku": prod.sku,
                    "current": prod.stock_level,
                    "reorder_point": prod.reorder_level,
                    "qty": recommended_reorder_qty,
                    "cost": round(recommended_reorder_qty * prod.price, 2)
                })

        # Calculate a 4-week predicted stock curve
        # Day 7, 14, 21, 28
        stock_curve = []
        for week in [1, 2, 3, 4]:
            projected_stock = max(0, int(prod.stock_level - (daily_velocity * week * 7)))
            stock_curve.append(projected_stock)

        predictions.append({
            "product_id": prod.id,
            "product_name": prod.name,
            "daily_sales_velocity": daily_velocity,
            "days_remaining": days_remaining,
            "risk_level": risk_level,
            "recommended_reorder_qty": recommended_reorder_qty,
            "predicted_stock_curve": stock_curve
        })

    # Generate a beautiful Markdown report
    report_lines = [
        "# 🤖 Intelligent Inventory Prediction & Health Report",
        f"**Generated at:** {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} (Fallback Heuristics Engine)",
        "",
        "## 📊 Executive Summary",
        f"Analyzed **{len(products)}** active product items against **{len(sales_history)}** historical sales transactions. "
        f"Detected **{len(high_risk_items)}** items at critical stockout risk and **{len(slow_moving_items)}** stagnant items.",
        ""
    ]

    if high_risk_items:
        report_lines.append("### 🚨 CRITICAL STOCKOUT ALERTS (High Risk)")
        for item in high_risk_items:
            prod_sales = sales_by_product.get(item.id, [])
            total_qty = sum(r.quantity for r in prod_sales)
            daily_vel = round(total_qty / days_span, 2)
            days_rem = round(item.stock_level / daily_vel, 1) if daily_vel > 0 else 0
            report_lines.append(
                f"- **{item.name}** (SKU: `{item.sku}`): Current stock **{item.stock_level} {item.unit}**. "
                f"Sales rate is **{daily_vel} units/day**. Estimated exhaustion in **{days_rem} days**."
            )
        report_lines.append("")

    if slow_moving_items:
        report_lines.append("### ⚠️ SLOW-MOVING / OVERSTOCK INVENTORY (Low Velocity)")
        for item in slow_moving_items:
            report_lines.append(
                f"- **{item.name}** (Category: *{item.category}*): Stagnant stock of **{item.stock_level} {item.unit}** with minimal sales velocity. "
                "Consider promotional discounting or bundle offers."
            )
        report_lines.append("")

    report_lines.append("## 📈 Actionable Purchase & Reorder Strategy")
    if reorder_recommendations:
        report_lines.append("| Product Name | SKU | Current Stock | Recommended Reorder | Est. Purchase Cost |")
        report_lines.append("| :--- | :--- | :---: | :---: | :---: |")
        for rec in reorder_recommendations:
            report_lines.append(f"| {rec['name']} | `{rec['sku']}` | {rec['current']} | **+{rec['qty']}** | ${rec['cost']:,} |")
    else:
        report_lines.append("All stock levels are currently healthy and within safe margins. No immediate reorders necessary.")
    
    report_lines.append("")
    report_lines.append("> [!NOTE]")
    report_lines.append("> This report was compiled using local statistical modeling. Connect a valid Gemini API Key to enable semantic analysis, seasonal trend indexing, and neural stock forecasting.")

    report_md = "\n".join(report_lines)

    return {
        "report": report_md,
        "predictions": predictions
    }

# Live Gemini AI Analysis
def run_gemini_analysis(api_key: str, products: List[ProductItem], sales_history: List[SalesRecord]) -> dict:
    """
    Sends data to Gemini API, requesting a structured JSON containing:
    1. A beautiful markdown-formatted analytical report.
    2. Predictive parameters (velocity, risk levels, remaining days, stock levels curves) for each product.
    """
    try:
        genai.configure(api_key=api_key)
        
        # Prepare the data payload in JSON string to embed in the prompt
        payload = {
            "products": [p.model_dump() for p in products],
            "sales_history": [s.model_dump() for s in sales_history]
        }
        
        prompt = f"""
You are an expert AI Stock Forecasting & Supply Chain optimization engine.
Analyze the following inventory status and sales transactions to produce a comprehensive report.

### Data Payload:
{json.dumps(payload, indent=2)}

### Guidelines:
1. Calculate average daily sales velocity based on the date range of the transactions.
2. Forecast stock level trends for each product for the next 4 weeks (Day 7, 14, 21, 28). If stock would hit 0, it stays at 0.
3. Identify Critical Stockout Risks (stockout predicted in < 10 days, or stock below safety/reorder margins).
4. Identify Slow-moving stock (high stock relative to extremely low sales velocity).
5. Compile a comprehensive, highly professional, English Executive Report in Markdown format. The report should look premium, offering strategic recommendations, and should use GitHub alert styles where applicable (e.g. `> [!IMPORTANT]`, `> [!WARNING]`).

### Response Format:
You must reply with a single, raw JSON object matching the following structure. Do not wrap it in markdown code blocks:
{{
  "report": "STRING (The detailed Markdown report in English)",
  "predictions": [
     {{
       "product_id": INT,
       "product_name": "STRING",
       "daily_sales_velocity": FLOAT (estimated daily units sold),
       "days_remaining": FLOAT (estimated days until stock hits 0, use 999.0 if stable/no sales),
       "risk_level": "HIGH" | "MEDIUM" | "LOW",
       "recommended_reorder_qty": INT (reorder quantity to maintain 30 days buffer, 0 if safe),
       "predicted_stock_curve": [INT, INT, INT, INT] (estimated stock level at Day 7, Day 14, Day 21, Day 28)
     }}
  ]
}}
"""
        
        model = genai.GenerativeModel('gemini-1.5-flash')
        response = model.generate_content(
            prompt, 
            generation_config={"response_mime_type": "application/json"}
        )
        
        # Parse the JSON response
        result = json.loads(response.text)
        return result
    except Exception as e:
        print(f"Gemini API Error: {e}. Falling back to heuristics...")
        # If API call fails, fall back to heuristic
        heuristic = run_heuristic_analysis(products, sales_history)
        heuristic["report"] = f"> [!WARNING]\n> Gemini API request failed ({str(e)}). Displaying fallback analysis reports.\n\n" + heuristic["report"]
        return heuristic

def analyze_stock_data(request_data: AnalysisRequest) -> dict:
    """
    Main analysis orchestrator. Determines if Gemini API key is configured.
    """
    api_key = os.getenv("GEMINI_API_KEY")
    if api_key and api_key.strip() and api_key != "YOUR_GEMINI_API_KEY_HERE":
        return run_gemini_analysis(api_key, request_data.products, request_data.sales_history)
    else:
        return run_heuristic_analysis(request_data.products, request_data.sales_history)
