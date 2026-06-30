using System;
using System.Collections.Generic;
using System.Linq;
using StockAgent.Models;

namespace StockAgent.Data
{
    public static class DbSeeder
    {
        public static void Seed(DataContext context)
        {
            // Seed products if empty
            if (!context.Products.Any())
            {
                var products = new List<Product>
                {
                    new Product { Name = "GigaByte GeForce RTX 4070 GPU", SKU = "GPU-RTX4070-GB", Category = "Electronics", Price = 599.99m, StockLevel = 8, ReorderLevel = 10, Unit = "units" },
                    new Product { Name = "Logitech MX Master 3S Mouse", SKU = "MOU-MXM3S-LOG", Category = "Electronics", Price = 99.99m, StockLevel = 45, ReorderLevel = 15, Unit = "units" },
                    new Product { Name = "AeroPress Go Coffee Maker", SKU = "COF-APGO-AER", Category = "Kitchenware", Price = 39.99m, StockLevel = 3, ReorderLevel = 8, Unit = "units" },
                    new Product { Name = "Organic Whole Milk (1L)", SKU = "BEV-MILK-ORG", Category = "Beverages", Price = 2.49m, StockLevel = 120, ReorderLevel = 40, Unit = "cartons" },
                    new Product { Name = "Stainless Steel Water Bottle", SKU = "OUT-H2O-BOT", Category = "Outdoors", Price = 24.99m, StockLevel = 12, ReorderLevel = 10, Unit = "units" },
                    new Product { Name = "Levis 511 Slim Jeans", SKU = "CLO-JNS511-LEV", Category = "Clothing", Price = 69.99m, StockLevel = 28, ReorderLevel = 12, Unit = "pairs" },
                    new Product { Name = "Sony WH-1000XM5 Headphones", SKU = "AUD-XM5-SONY", Category = "Electronics", Price = 349.99m, StockLevel = 4, ReorderLevel = 5, Unit = "units" }
                };

                context.Products.AddRange(products);
                context.SaveChanges();

                // Generate historical sales over the last 90 days
                var random = new Random(42); // Seeded random for reproducible data
                var startDate = DateTime.UtcNow.Date.AddDays(-90);
                var salesHistory = new List<SalesRecord>();

                foreach (var product in context.Products.ToList())
                {
                    // Define sales velocity parameters per product type
                    double saleProbability = 0.5; // default 50% chance of sales per day
                    int minSaleQty = 1;
                    int maxSaleQty = 3;

                    if (product.SKU == "BEV-MILK-ORG") // High frequency beverage
                    {
                        saleProbability = 1.0; // Sells every single day
                        minSaleQty = 5;
                        maxSaleQty = 15;
                    }
                    else if (product.SKU == "MOU-MXM3S-LOG") // Regular electronic
                    {
                        saleProbability = 0.7;
                        minSaleQty = 1;
                        maxSaleQty = 4;
                    }
                    else if (product.SKU == "GPU-RTX4070-GB") // High price, slower sales
                    {
                        saleProbability = 0.3;
                        minSaleQty = 1;
                        maxSaleQty = 1;
                    }
                    else if (product.SKU == "COF-APGO-AER") // Medium steady
                    {
                        saleProbability = 0.6;
                        minSaleQty = 1;
                        maxSaleQty = 3;
                    }

                    for (int day = 0; day < 90; day++)
                    {
                        var saleDate = startDate.AddDays(day);

                        // Skip random days based on probability
                        if (random.NextDouble() > saleProbability) continue;

                        int quantitySold = random.Next(minSaleQty, maxSaleQty + 1);
                        salesHistory.Add(new SalesRecord
                        {
                            ProductId = product.Id,
                            SaleDate = saleDate.AddHours(random.Next(9, 18)), // daytime sales
                            Quantity = quantitySold,
                            PricePerUnit = product.Price
                        });
                    }
                }

                context.SalesHistory.AddRange(salesHistory);
                context.SaveChanges();
            }
        }
    }
}
