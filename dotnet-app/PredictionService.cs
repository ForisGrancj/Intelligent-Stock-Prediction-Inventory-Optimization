using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Net.Http.Json;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using StockAgent.Models;

namespace StockAgent.Services
{
    public interface IPredictionService
    {
        Task<PredictionResponseDto?> GetPredictionAsync(List<Product> products, List<SalesRecord> salesHistory);
    }

    public class PredictionService : IPredictionService
    {
        private readonly HttpClient _httpClient;
        private readonly string _pythonBackendUrl;

        public PredictionService(HttpClient httpClient, IConfiguration configuration)
        {
            _httpClient = httpClient;
            // Get configured Python URL or default to localhost:8000
            _pythonBackendUrl = configuration["PythonBackendUrl"] ?? "http://localhost:8000";
        }

        public async Task<PredictionResponseDto?> GetPredictionAsync(List<Product> products, List<SalesRecord> salesHistory)
        {
            // Map Entity Models to DTOs
            var requestDto = new PredictionRequestDto();

            foreach (var p in products)
            {
                requestDto.products.Add(new ProductDto
                {
                    id = p.Id,
                    name = p.Name,
                    sku = p.SKU,
                    category = p.Category,
                    price = (double)p.Price,
                    stock_level = p.StockLevel,
                    reorder_level = p.ReorderLevel,
                    unit = p.Unit
                });
            }

            foreach (var s in salesHistory)
            {
                requestDto.sales_history.Add(new SalesRecordDto
                {
                    product_id = s.ProductId,
                    sale_date = s.SaleDate.ToString("o"), // ISO 8601 string
                    quantity = s.Quantity,
                    price_per_unit = (double)s.PricePerUnit
                });
            }

            try
            {
                var response = await _httpClient.PostAsJsonAsync($"{_pythonBackendUrl}/api/predict", requestDto);
                response.EnsureSuccessStatusCode();

                var predictionResult = await response.Content.ReadFromJsonAsync<PredictionResponseDto>();
                return predictionResult;
            }
            catch (Exception ex)
            {
                // Log exception or handle appropriately
                Console.WriteLine($"Error calling Python prediction API: {ex.Message}");
                
                // Return a mock/error response rather than crashing the system
                return new PredictionResponseDto
                {
                    report = $"> [!CAUTION]\n> **Failed to communicate with Python AI backend at {_pythonBackendUrl}**.\n> \n> **Error details:** {ex.Message}\n> \n> Please verify that the FastAPI backend server is running and accessible.",
                    predictions = new List<ProductPredictionCurveDto>()
                };
            }
        }
    }
}
