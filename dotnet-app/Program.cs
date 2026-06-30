using Microsoft.AspNetCore.Builder;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using System;
using System.Linq;
using System.Threading.Tasks;
using StockAgent.Data;
using StockAgent.Models;
using StockAgent.Services;

var builder = WebApplication.CreateBuilder(args);

// Add DbContext with SQLite
builder.Services.AddDbContext<DataContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=stock.db"));

// Add HTTP Client and Prediction Service
builder.Services.AddHttpClient<IPredictionService, PredictionService>();

// Enable CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader();
    });
});

var app = builder.Build();

// Enable CORS
app.UseCors("AllowAll");

// Serve static HTML/JS/CSS files from wwwroot
app.UseDefaultFiles();
app.UseStaticFiles();

// Database initialization and seeding
using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider.GetRequiredService<DataContext>();
    // Automatically creates SQLite DB file and tables based on EF Core model schema
    context.Database.EnsureCreated();
    DbSeeder.Seed(context);
}

// API Endpoints

// 1. Get all products
app.MapGet("/api/products", async (DataContext db) =>
{
    var products = await db.Products.ToListAsync();
    return Results.Ok(products);
});

// 2. Add or update product (CRUD support)
app.MapPost("/api/products", async (DataContext db, Product product) =>
{
    if (product.Id == 0)
    {
        db.Products.Add(product);
    }
    else
    {
        db.Entry(product).State = EntityState.Modified;
    }
    await db.SaveChangesAsync();
    return Results.Ok(product);
});

// 3. Restock / Reorder action (Simulate purchase arrival)
app.MapPost("/api/products/{id:int}/restock", async (DataContext db, int id, RestockRequest request) =>
{
    var product = await db.Products.FindAsync(id);
    if (product == null) return Results.NotFound($"Product with ID {id} not found.");

    product.StockLevel += request.Quantity;
    await db.SaveChangesAsync();

    // Log this restock as a special log or just return success
    return Results.Ok(new { message = $"Successfully restocked {request.Quantity} {product.Unit} for {product.Name}.", currentStock = product.StockLevel });
});

// 4. Get full sales history
app.MapGet("/api/sales", async (DataContext db) =>
{
    var sales = await db.SalesHistory.OrderByDescending(s => s.SaleDate).ToListAsync();
    return Results.Ok(sales);
});

// 5. Trigger AI Stock Forecast and Analysis
app.MapPost("/api/predict", async (DataContext db, IPredictionService predictionService) =>
{
    var products = await db.Products.ToListAsync();
    var sales = await db.SalesHistory.ToListAsync();

    if (!products.Any())
    {
        return Results.BadRequest("No product inventory data found to analyze.");
    }

    var analysisResult = await predictionService.GetPredictionAsync(products, sales);
    if (analysisResult == null)
    {
        return Results.Problem("An error occurred while compiling predictions from the AI service.");
    }

    return Results.Ok(analysisResult);
});

app.Run();

// DTO for restock API request
public record RestockRequest(int Quantity);
