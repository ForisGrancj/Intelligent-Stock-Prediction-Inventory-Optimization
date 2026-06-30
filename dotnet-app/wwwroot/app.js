// Global state
let products = [];
let predictionsData = [];
let forecastChartInstance = null;
let selectedProductIdForRestock = null;

// API Base URLs
const API_URL = ""; // Relative path as it is hosted in the same service

// DOM Elements
const productsTableBody = document.querySelector("#products-table tbody");
const runAiBtn = document.getElementById("run-ai-btn");
const agentReportContainer = document.getElementById("agent-report-container");
const chartProductSelect = document.getElementById("chart-product-select");
const restockModal = document.getElementById("restock-modal");
const restockProductName = document.getElementById("restock-product-name");
const restockQtyInput = document.getElementById("restock-qty");
const confirmRestockBtn = document.getElementById("confirm-restock-btn");
const cancelRestockBtn = document.getElementById("cancel-restock-btn");
const closeModalSpan = document.querySelector(".close-modal");

// KPI Elements
const kpiTotalProducts = document.getElementById("kpi-total-products");
const kpiStockoutRisks = document.getElementById("kpi-stockout-risks");
const kpiBelowReorder = document.getElementById("kpi-below-reorder");
const kpiEngineMode = document.getElementById("kpi-engine-mode");
const kpiEngineDetails = document.getElementById("kpi-engine-details");

// Initialize Dashboard
document.addEventListener("DOMContentLoaded", () => {
    initApp();
    setupTabListeners();
    setupModalListeners();
});

async function initApp() {
    await fetchInventory();
    await checkBackendHealth();
}

// 1. Fetch Inventory from DB
async function fetchInventory() {
    try {
        const res = await fetch(`${API_URL}/api/products`);
        if (!res.ok) throw new Error("Failed to load products");
        products = await res.json();
        
        renderProductsTable();
        calculateBaseKPIs();
    } catch (err) {
        console.error(err);
        productsTableBody.innerHTML = `<tr><td colspan="8" class="text-center text-red"><i class="fa-solid fa-triangle-exclamation"></i> Error loading inventory.</td></tr>`;
    }
}

// Check FastAPI Health
async function checkBackendHealth() {
    try {
        // First get from C# if it knows engine mode
        const res = await fetch(`http://localhost:8000/health`);
        if (res.ok) {
            const health = await res.json();
            kpiEngineMode.textContent = health.mode === "Gemini Engine" ? "Gemini 1.5" : "Local Heuristic";
            kpiEngineDetails.textContent = health.api_key_set ? "Connected to Google AI Cloud" : "No API key; local fallback active";
        }
    } catch {
        // Fallback or assume fallback
        kpiEngineMode.textContent = "AI Agent Gateway";
        kpiEngineDetails.textContent = "FastAPI Service Offline / Fallback Active";
    }
}

// 2. Render Products Table
function renderProductsTable() {
    if (products.length === 0) {
        productsTableBody.innerHTML = `<tr><td colspan="8" class="text-center">No products found in database.</td></tr>`;
        return;
    }

    productsTableBody.innerHTML = "";
    products.forEach(p => {
        const isBelowReorder = p.stockLevel <= p.reorderLevel;
        let statusClass = "success";
        let statusText = "Safe";
        
        if (p.stockLevel === 0) {
            statusClass = "danger";
            statusText = "Stockout";
        } else if (isBelowReorder) {
            statusClass = "warning";
            statusText = "Low Stock";
        }

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${escapeHtml(p.name)}</strong></td>
            <td><span class="panel-subtitle">${escapeHtml(p.category)}</span></td>
            <td><code>${escapeHtml(p.sku)}</code></td>
            <td>$${p.price.toFixed(2)}</td>
            <td><strong>${p.stockLevel}</strong> <small class="text-muted">${p.unit}</small></td>
            <td>${p.reorderLevel} <small class="text-muted">${p.unit}</small></td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td>
                <button class="btn btn-secondary btn-xs restock-btn" data-id="${p.id}" data-name="${p.name}">
                    <i class="fa-solid fa-truck-ramp-box"></i> Restock
                </button>
            </td>
        `;
        productsTableBody.appendChild(tr);
    });

    // Add listeners to restock buttons
    document.querySelectorAll(".restock-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
            const target = e.currentTarget;
            openRestockModal(parseInt(target.dataset.id), target.dataset.name);
        });
    });
}

// 3. Calculate Base KPIs from Product list
function calculateBaseKPIs() {
    kpiTotalProducts.textContent = products.length;
    
    const belowReorderCount = products.filter(p => p.stockLevel <= p.reorderLevel).length;
    kpiBelowReorder.textContent = belowReorderCount;
}

// 4. Trigger AI Forecasting & Predict
runAiBtn.addEventListener("click", async () => {
    // Set Loading State
    runAiBtn.disabled = true;
    runAiBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Analyzing...`;
    agentReportContainer.innerHTML = `
        <div class="terminal-placeholder">
            <i class="fa-solid fa-brain-circuit fa-spin pulse-icon"></i>
            <h3>Autonomous Agent Ingesting Database...</h3>
            <p>Gathering stock quantities, calculating sales rate coefficients, and running predictive forecasting...</p>
        </div>
    `;

    try {
        const response = await fetch(`${API_URL}/api/predict`, {
            method: "POST"
        });

        if (!response.ok) throw new Error("Failed to trigger predictions");

        const data = await response.json();
        predictionsData = data.predictions || [];

        // 1. Render Markdown report
        if (data.report) {
            agentReportContainer.innerHTML = marked.parse(data.report);
        } else {
            agentReportContainer.innerHTML = `<p class="text-red">Prediction engine completed but returned no text report.</p>`;
        }

        // 2. Process risks and update KPI cards
        const highRiskCount = predictionsData.filter(p => p.risk_level === "HIGH").length;
        kpiStockoutRisks.textContent = highRiskCount;
        
        if (highRiskCount > 0) {
            document.getElementById("kpi-stockout-desc").textContent = `Critical alerts on ${highRiskCount} items!`;
            document.getElementById("kpi-stockout-desc").classList.add("text-red");
        } else {
            document.getElementById("kpi-stockout-desc").textContent = "All items have safe margins";
            document.getElementById("kpi-stockout-desc").classList.remove("text-red");
        }

        // 3. Populate chart select dropdown
        populateChartSelect();

        // 4. Draw Initial Chart
        if (predictionsData.length > 0) {
            // Find first high risk product, or just first product
            const firstTarget = predictionsData.find(p => p.risk_level === "HIGH") || predictionsData[0];
            chartProductSelect.value = firstTarget.product_id;
            updateForecastChart(firstTarget.product_id);
        }

        // Smooth switch visual tabs to Report
        switchTab("report-tab");

    } catch (error) {
        console.error("AI Error:", error);
        agentReportContainer.innerHTML = `
            <div class="terminal-placeholder text-red">
                <i class="fa-solid fa-circle-exclamation text-red" style="font-size: 3rem;"></i>
                <h3>AI Prediction Request Failed</h3>
                <p>${error.message}</p>
                <button class="btn btn-secondary btn-glow" onclick="initApp()">Retry Connection</button>
            </div>
        `;
    } finally {
        runAiBtn.disabled = false;
        runAiBtn.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles"></i> Run AI Analysis`;
    }
});

// 5. Populate Chart Select dropdown
function populateChartSelect() {
    chartProductSelect.innerHTML = "";
    if (predictionsData.length === 0) {
        chartProductSelect.innerHTML = `<option value="">Run AI prediction first...</option>`;
        return;
    }

    predictionsData.forEach(p => {
        const option = document.createElement("option");
        option.value = p.product_id;
        option.textContent = `${escapeHtml(p.product_name)} (Daily Sales: ${p.daily_sales_velocity}/day)`;
        chartProductSelect.appendChild(option);
    });

    chartProductSelect.addEventListener("change", (e) => {
        if (e.target.value) {
            updateForecastChart(parseInt(e.target.value));
        }
    });
}

// 6. Draw Chart using Chart.js
function updateForecastChart(productId) {
    const pred = predictionsData.find(p => p.product_id === productId);
    if (!pred) return;

    // Find original product to check current stock
    const orig = products.find(p => p.id === productId);
    const currentStock = orig ? orig.stockLevel : 0;
    const reorderLevel = orig ? orig.reorderLevel : 0;

    const ctx = document.getElementById("forecast-chart").getContext("2d");

    // Labels: Today, Week 1, Week 2, Week 3, Week 4
    const labels = ["Today", "Week 1", "Week 2", "Week 3", "Week 4"];
    const dataPoints = [currentStock, ...pred.predicted_stock_curve];
    const reorderPoints = Array(5).fill(reorderLevel);

    if (forecastChartInstance) {
        forecastChartInstance.destroy();
    }

    forecastChartInstance = new Chart(ctx, {
        type: "line",
        data: {
            labels: labels,
            datasets: [
                {
                    label: "Projected Stock Level",
                    data: dataPoints,
                    borderColor: "#3b82f6",
                    backgroundColor: "rgba(59, 130, 246, 0.15)",
                    borderWidth: 3,
                    fill: true,
                    tension: 0.3,
                    pointBackgroundColor: "#3b82f6",
                    pointRadius: 5
                },
                {
                    label: "Safety / Reorder Point",
                    data: reorderPoints,
                    borderColor: "#ef4444",
                    borderDash: [5, 5],
                    borderWidth: 2,
                    fill: false,
                    pointRadius: 0
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: "#94a3b8",
                        font: {
                            family: "Inter"
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: "rgba(255, 255, 255, 0.05)"
                    },
                    ticks: {
                        color: "#94a3b8"
                    }
                },
                x: {
                    grid: {
                        color: "rgba(255, 255, 255, 0.05)"
                    },
                    ticks: {
                        color: "#94a3b8"
                    }
                }
            }
        }
    });
}

// 7. Tabs switcher
function setupTabListeners() {
    document.querySelectorAll(".tab-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
            const targetTabId = e.currentTarget.dataset.tab;
            switchTab(targetTabId);
        });
    });
}

function switchTab(tabId) {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));

    const activeBtn = document.querySelector(`.tab-btn[data-tab="${tabId}"]`);
    const activeContent = document.getElementById(tabId);

    if (activeBtn && activeContent) {
        activeBtn.classList.add("active");
        activeContent.classList.add("active");
    }
}

// 8. Restock Dialog Modal Handler
function setupModalListeners() {
    closeModalSpan.addEventListener("click", closeRestockModal);
    cancelRestockBtn.addEventListener("click", closeRestockModal);
    
    confirmRestockBtn.addEventListener("click", async () => {
        const qty = parseInt(restockQtyInput.value);
        if (isNaN(qty) || qty <= 0) {
            alert("Please enter a valid stock quantity.");
            return;
        }

        confirmRestockBtn.disabled = true;
        confirmRestockBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Processing...`;

        try {
            const res = await fetch(`${API_URL}/api/products/${selectedProductIdForRestock}/restock`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ quantity: qty })
            });

            if (!res.ok) throw new Error("Restock order failed on server.");

            const data = await res.json();
            
            // Close modal, update UI lists
            closeRestockModal();
            await fetchInventory(); // Refresh DB states

            // If predictions were already run, we re-run them silently to update the charts/forecasts!
            if (predictionsData.length > 0) {
                runAiBtn.click();
            }

            alert(data.message);

        } catch (err) {
            console.error(err);
            alert(`Error restocking: ${err.message}`);
        } finally {
            confirmRestockBtn.disabled = false;
            confirmRestockBtn.innerHTML = `Process Order`;
        }
    });

    // Close modal when clicking outside content area
    window.addEventListener("click", (e) => {
        if (e.target === restockModal) {
            closeRestockModal();
        }
    });
}

function openRestockModal(id, name) {
    selectedProductIdForRestock = id;
    restockProductName.textContent = name;
    
    // Suggest a default reorder quantity based on safety limits if known
    const prod = products.find(p => p.id === id);
    if (prod) {
        restockQtyInput.value = Math.max(prod.reorderLevel * 2, 25);
    } else {
        restockQtyInput.value = 25;
    }

    restockModal.classList.add("active");
}

function closeRestockModal() {
    restockModal.classList.remove("active");
    selectedProductIdForRestock = null;
}

// Helpers
function escapeHtml(str) {
    if (!str) return "";
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
