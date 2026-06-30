using Microsoft.EntityFrameworkCore;
using StockAgent.Models;

namespace StockAgent.Data
{
    public class DataContext : DbContext
    {
        public DataContext(DbContextOptions<DataContext> options) : base(options)
        {
        }

        public DbSet<Product> Products => Set<Product>();
        public DbSet<SalesRecord> SalesHistory => Set<SalesRecord>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // Configure schema/constraints if necessary
            modelBuilder.Entity<Product>().HasKey(p => p.Id);
            modelBuilder.Entity<SalesRecord>().HasKey(s => s.Id);
        }
    }
}
