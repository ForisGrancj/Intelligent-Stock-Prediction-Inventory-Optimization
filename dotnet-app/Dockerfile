# --- Build Stage ---
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Copy csproj and restore dependencies
COPY ["dotnet-app.csproj", "./"]
RUN dotnet restore "dotnet-app.csproj"

# Copy remaining source code and publish release assets
COPY . .
RUN dotnet publish "dotnet-app.csproj" -c Release -o /app/publish /p:UseAppHost=false

# --- Runtime Stage ---
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app

# Copy compiled assets from build stage
COPY --from=build /app/publish .

# Expose port 80 (standard HTTP port inside container)
EXPOSE 80

# Run the API web service
ENTRYPOINT ["dotnet", "dotnet-app.dll", "--urls=http://0.0.0.0:80"]
