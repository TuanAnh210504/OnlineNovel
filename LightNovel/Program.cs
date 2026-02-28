using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.UI.Services;
using Microsoft.EntityFrameworkCore;
using LightNovel.Models;
using LightNovel.Services;
using LightNovel.Services.Payments;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);

// Get connection string from appsettings.json
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");

// Register DbContext with SQL Server
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlServer(connectionString));

// Configure Identity with ApplicationUser and IdentityRole
builder.Services.AddDefaultIdentity<ApplicationUser>(options =>
{
    options.SignIn.RequireConfirmedAccount = true;
    options.SignIn.RequireConfirmedEmail = true;

    // Password settings if needed
    options.Password.RequireDigit = true;
    options.Password.RequireLowercase = true;
    options.Password.RequireUppercase = true;
    options.Password.RequireNonAlphanumeric = true;
    options.Password.RequiredLength = 8;

    // Lockout settings if needed
    options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
    options.Lockout.MaxFailedAccessAttempts = 5;
})
    .AddRoles<IdentityRole>()
    .AddEntityFrameworkStores<ApplicationDbContext>()
    .AddDefaultTokenProviders(); // Make sure this is added for email confirmation tokens

// Add email services
builder.Services.AddTransient<EmailService>();
builder.Services.AddTransient<IEmailSender, IdentityEmailSender>();

builder.Services.AddControllersWithViews(options =>
{
    // Add a global authorization filter - BUT exclude the Account area
    options.Filters.Add(new Microsoft.AspNetCore.Mvc.Authorization.AuthorizeFilter());
}).AddSessionStateTempDataProvider(); ;

// Explicitly add Razor Pages
builder.Services.AddRazorPages(options =>
{
    // Important: Allow anonymous access to account pages
    options.Conventions.AllowAnonymousToAreaFolder("Identity", "/Account");
});

builder.Services.AddDistributedMemoryCache();
builder.Services.AddSession(options =>
{
    options.IdleTimeout = TimeSpan.FromMinutes(30);
    options.Cookie.HttpOnly = true;
    options.Cookie.IsEssential = true;
});

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
        options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
    });

// Dành cho Web controllers (v?n áp d?ng AuthorizeFilter)
builder.Services.AddControllersWithViews(options =>
{
    options.Filters.Add(new Microsoft.AspNetCore.Mvc.Authorization.AuthorizeFilter());
}).AddSessionStateTempDataProvider();
// Add HttpClient for MoMo service
builder.Services.AddHttpClient<LightNovel.Services.Payments.MoMoPaymentService>();

// Register payment services by their CONCRETE types
// The PaymentServiceFactory will resolve these specific types.
builder.Services.AddScoped<LightNovel.Services.Payments.StripePaymentService>();
builder.Services.AddScoped<LightNovel.Services.Payments.BankTransferPaymentService>();
builder.Services.AddScoped<LightNovel.Services.Payments.MoMoPaymentService>();
builder.Services.AddScoped<LightNovel.Services.Scrapers.INovelScraperService, LightNovelPubScraperService>();

// Add other specific payment services if have (e.g., VNPAYPaymentService)

// Register the PaymentServiceFactory
builder.Services.AddScoped<LightNovel.Services.Payments.PaymentServiceFactory>();

var app = builder.Build();

// Add session middleware - this must be called before UseMvc
app.UseSession();

// Middleware
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles();
app.UseRouting();
app.UseAuthentication(); // Must be before UseAuthorization
app.UseAuthorization();

app.MapControllerRoute(
    name: "areas",
    pattern: "{area:exists}/{controller=Admin}/{action=Index}/{id?}");

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

app.MapRazorPages();
app.MapControllers();
// Seed roles and admin account
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    await ApplicationDbContextSeed.SeedRolesAndAdminAsync(services);
}

app.Run();