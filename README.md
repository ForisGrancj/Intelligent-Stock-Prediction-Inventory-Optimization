# StockPulse 🤖 AI-Powered Stock Prediction & Optimization Agent

StockPulse is a modern, full-stack warehouse inventory forecasting and restock recommendation engine. It combines a C# .NET Web API database service with a Python FastAPI AI forecasting service powered by Google Gemini AI. 

The dashboard provides real-time warehouse metrics, automatic stockout alerts, interactive stock drawdown forecasting charts, and an automated supplier restock action flow.

---

## 📸 Dashboard Preview

The dashboard features a high-fidelity glassmorphic dark-mode design with responsive layout states, metric alerts, interactive SVG icons, and smooth transitions:

- **Inventory Warehousing Grid**: Displays product items, Categories, SKUs, Prices, and Stock levels mapped to custom safety-margin badges.
- **Interactive Reordering Dialogs**: Allows managers to process supplier restock orders directly from the table, updating the SQLite ledger and metrics instantly.
- **AI Analytics Reports**: Renders a comprehensive markdown-styled analysis detailing daily sales velocity, remaining days of stock, overstock alerts, and pricing estimates.
- **Visual Stock Forecast Chart**: Dynamic line chart (built on Chart.js) forecasting weekly stock level curves plotted against critical safety limits.

---

## ⚙️ System Architecture

```mermaid
graph TD
    A[Glassmorphic Frontend - Browser] <-->|HTTP Requests| B[C# .NET Core Web API]
    B <-->|SQLite + Entity Framework Core| C[(Database stock.db)]
    B <-->|HTTP POST /api/predict| D[FastAPI Python Backend]
    D <-->|Google Gemini SDK| E[Google Gemini Cloud Service]
```

1. **Frontend Client**: Served by the .NET host. Uses HTML, vanilla CSS (glassmorphism design), and client-side JavaScript.
2. **C# .NET Backend Service**: Manages DB queries, seeds default products with 90 days of transactions (~400 entries) on startup, and proxies requests to the Python server.
3. **Python FastAPI Backend**: Running on port 8000. It reads data, extracts sales rates, and generates predictions. If a `GEMINI_API_KEY` is not present, it automatically defaults to an in-house statistical heuristic model so the application runs immediately out-of-the-box.

---

## 🛠️ Tech Stack

- **Frontend**: HTML5, Vanilla CSS3 (Glassmorphism, variables, flexbox/grid), Javascript (ES6), Chart.js, Marked.js.
- **C# .NET Service**: .NET Core 8.0, ASP.NET Core Minimal APIs, Entity Framework Core SQLite, HttpClient.
- **Python Service**: Python 3.11, FastAPI, Uvicorn, google-generativeai, Pydantic, Python-dotenv.
- **Deployment**: Docker, Docker Compose.

---

## 🚀 Quick Start with Docker (Recommended)

Make sure [Docker Desktop](https://www.docker.com/products/docker-desktop/) is installed and running on your system, then:

1. Clone this repository and open the directory.
2. Build and launch the containers:
   ```bash
   docker-compose up --build -d
   ```
3. Open your browser and navigate to **[http://localhost:5100](http://localhost:5100)**.
4. (Optional) Paste your Gemini API key inside `python-backend/.env` under `GEMINI_API_KEY=` to enable live neural forecasts. If left empty, the engine uses local fallback metrics.

To stop the containers:
```bash
docker-compose down
```

---

## 🔧 Run Locally (Alternative)

If you prefer to run the services directly on your host machine:

### 1. Python Backend
1. Navigate to the folder:
   ```bash
   cd python-backend
   ```
2. Create and activate a virtual environment:
   ```bash
   python -m venv venv
   # On Windows (PowerShell):
   .\venv\Scripts\Activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start FastAPI server:
   ```bash
   python main.py
   ```
   *(FastAPI starts on port 8000)*

### 2. C# .NET Web Service
1. Open a new terminal and navigate to the folder:
   ```bash
   cd dotnet-app
   ```
2. Build and execute the app:
   ```bash
   dotnet run --urls=http://localhost:5100
   ```
3. Open **[http://localhost:5100](http://localhost:5100)** in your browser.

---

## 🔒 Environment Configuration

To enable live Gemini AI models:
1. Open `python-backend/.env`.
2. Add your Gemini key:
   ```env
   GEMINI_API_KEY=AIzaSyD...
   PORT=8000
   ```
3. Restart the Python service or Docker containers.

---

## 📄 License

This project is licensed under the MIT License. Feel free to use and extend it!
