using System;
using System.Collections.Generic;

namespace StockAgent.Models
{
    // Database Entity Models
    public class Product
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string SKU { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public decimal Price { get; set; }
        public int StockLevel { get; set; }
        public int ReorderLevel { get; set; }
        public string Unit { get; set; } = "units";
    }

    public class SalesRecord
    {
        public int Id { get; set; }
        public int ProductId { get; set; }
        public DateTime SaleDate { get; set; }
        public int Quantity { get; set; }
        public decimal PricePerUnit { get; set; }
    }

    // Data Transfer Objects for FastAPI Communication
    public class ProductDto
    {
        public int id { get; set; }
        public string name { get; set; } = string.Empty;
        public string sku { get; set; } = string.Empty;
        public string category { get; set; } = string.Empty;
        public double price { get; set; }
        public int stock_level { get; set; }
        public int reorder_level { get; set; }
        public string unit { get; set; } = "units";
    }

    public class SalesRecordDto
    {
        public int product_id { get; set; }
        public string sale_date { get; set; } = string.Empty;
        public int quantity { get; set; }
        public double price_per_unit { get; set; }
    }

    public class PredictionRequestDto
    {
        public List<ProductDto> products { get; set; } = new();
        public List<SalesRecordDto> sales_history { get; set; } = new();
    }

    public class ProductPredictionCurveDto
    {
        public int product_id { get; set; }
        public string product_name { get; set; } = string.Empty;
        public double daily_sales_velocity { get; set; }
        public double days_remaining { get; set; }
        public string risk_level { get; set; } = "LOW";
        public int recommended_reorder_qty { get; set; }
        public List<int> predicted_stock_curve { get; set; } = new();
    }

    public class PredictionResponseDto
    {
        public string report { get; set; } = string.Empty;
        public List<ProductPredictionCurveDto> predictions { get; set; } = new();
    }
}
