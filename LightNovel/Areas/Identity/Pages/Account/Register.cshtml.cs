#nullable disable

using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Text;
using System.Text.Encodings.Web;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using LightNovel.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.UI.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Logging;
using Microsoft.EntityFrameworkCore;

namespace LightNovel.Areas.Identity.Pages.Account
{
    public class RegisterModel : PageModel
    {
        private readonly SignInManager<ApplicationUser> _signInManager;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IUserStore<ApplicationUser> _userStore;
        private readonly IUserEmailStore<ApplicationUser> _emailStore;
        private readonly ILogger<RegisterModel> _logger;
        private readonly IEmailSender _emailSender;
        private readonly ApplicationDbContext _context; // Inject DbContext if needed for UserWallet

        public RegisterModel(
            UserManager<ApplicationUser> userManager,
            IUserStore<ApplicationUser> userStore,
            SignInManager<ApplicationUser> signInManager,
            ILogger<RegisterModel> logger,
            IEmailSender emailSender,
            ApplicationDbContext context) // Inject ApplicationDbContext
        {
            _userManager = userManager;
            _userStore = userStore;
            _emailStore = GetEmailStore();
            _signInManager = signInManager;
            _logger = logger;
            _emailSender = emailSender;
            _context = context; // Assign injected DbContext
        }

        [BindProperty]
        public InputModel Input { get; set; }

        public string ReturnUrl { get; set; }

        public IList<AuthenticationScheme> ExternalLogins { get; set; }

        public class InputModel
        {
            [Required]
            [EmailAddress]
            [Display(Name = "Email")]
            public string Email { get; set; }

            [Required]
            [StringLength(100, ErrorMessage = "The {0} must be at least {2} and at max {1} characters long.", MinimumLength = 6)]
            [DataType(DataType.Password)]
            [Display(Name = "Password")]
            public string Password { get; set; }

            [DataType(DataType.Password)]
            [Display(Name = "Confirm password")]
            [Compare("Password", ErrorMessage = "The password and confirmation password do not match.")]
            public string ConfirmPassword { get; set; }
        }

        public async Task OnGetAsync(string returnUrl = null)
        {
            ReturnUrl = returnUrl;
            ExternalLogins = (await _signInManager.GetExternalAuthenticationSchemesAsync()).ToList();
        }

        public async Task<IActionResult> OnPostAsync(string? returnUrl = null)
        {
            returnUrl ??= Url.Content("~/");
            ExternalLogins = (await _signInManager.GetExternalAuthenticationSchemesAsync()).ToList();

            if (ModelState.IsValid)
            {
                var user = CreateUser();

                // Set username and email
                await _userStore.SetUserNameAsync(user, Input.Email, CancellationToken.None);
                await _emailStore.SetEmailAsync(user, Input.Email, CancellationToken.None);

                // Set custom properties for ApplicationUser
                user.DisplayName = Input.Email; // You might want a separate DisplayName field in the InputModel later
                user.Registered = DateTime.UtcNow;
                user.LastActivity = DateTime.UtcNow;

                // Create the user with password
                var result = await _userManager.CreateAsync(user, Input.Password);

                if (result.Succeeded)
                {
                    _logger.LogInformation("User '{Email}' created a new account with password.", Input.Email);

                    // Assign a default role (e.g., "User")
                    // Ensure the "User" role exists (you can seed it in Program.cs or elsewhere)
                    var roleResult = await _userManager.AddToRoleAsync(user, "User");
                    if (!roleResult.Succeeded)
                    {
                        _logger.LogError("Failed to add user '{Email}' to role 'User'. Errors: {Errors}", Input.Email, string.Join(", ", roleResult.Errors.Select(e => e.Description)));
                        // Decide if this is a critical failure. For now, we'll proceed.
                    }

                    // Create a UserWallet for the new user
                    var userWallet = new UserWallet { UserId = user.Id, NovelCoins = 0, LastUpdated = DateTime.UtcNow };
                    _context.UserWallets.Add(userWallet);
                    // SaveChanges for UserWallet will be called later or by Identity operations.
                    // For safety, an explicit SaveChanges after all operations on _context is good.

                    var userId = await _userManager.GetUserIdAsync(user);

                    // Generate and send email confirmation token
                    _logger.LogInformation("Generating email confirmation token for user '{UserId}'.", userId);
                    var emailConfirmationToken = await _userManager.GenerateEmailConfirmationTokenAsync(user);
                    emailConfirmationToken = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(emailConfirmationToken));
                    var callbackUrl = Url.Page(
                        "/Account/ConfirmEmail",
                        pageHandler: null,
                        values: new { area = "Identity", userId = userId, code = emailConfirmationToken, returnUrl = returnUrl },
                        protocol: Request.Scheme);

                    await _emailSender.SendEmailAsync(Input.Email, "Confirm your email for LightNovelLT",
                        $"Please confirm your account by <a href='{HtmlEncoder.Default.Encode(callbackUrl)}'>clicking here</a>.");
                    _logger.LogInformation("Email confirmation sent to '{Email}'. Callback URL: {CallbackUrl}", Input.Email, callbackUrl);


                    // *** Generate and store custom token in AspNetUserTokens ***
                    var identityTokenProvider = TokenOptions.DefaultProvider; // Use Identity's default system provider
                    var tokenPurpose = "PostRegistrationBonus";           // A unique string for this specific token's purpose

                    _logger.LogInformation("Generating custom token for purpose '{TokenPurpose}' for user '{UserId}'.", tokenPurpose, userId);
                    var customTokenValueToStore = await _userManager.GenerateUserTokenAsync(user, identityTokenProvider, tokenPurpose);

                    if (!string.IsNullOrEmpty(customTokenValueToStore))
                    {
                        // For storing in AspNetUserTokens, define your app-specific "login provider" and "token name"
                        // These are just keys for the AspNetUserTokens table for your app's custom tokens.
                        var appSpecificLoginProvider = "LightNovelApp"; // Your application's unique key
                        var appSpecificTokenName = tokenPurpose;       // Use the purpose as the name for clarity

                        _logger.LogInformation("Storing custom token. Provider: '{AppLoginProvider}', Name: '{AppTokenName}', User: {UserId}",
                            appSpecificLoginProvider, appSpecificTokenName, userId);
                        var tokenStorageResult = await _userManager.SetAuthenticationTokenAsync(user, appSpecificLoginProvider, appSpecificTokenName, customTokenValueToStore);

                        if (tokenStorageResult.Succeeded)
                        {
                            _logger.LogInformation("Successfully stored custom token '{TokenName}' (Value: [REDACTED]) for user {UserId} under provider {LoginProvider}.",
                                appSpecificTokenName, userId, appSpecificLoginProvider);
                            // You could potentially pass customTokenValueToStore to the confirmation page via TempData if needed for immediate display/use.
                            // TempData["RegistrationBonusToken"] = customTokenValueToStore;
                        }
                        else
                        {
                            _logger.LogError("Failed to store custom token '{TokenName}' for user {UserId} under provider {LoginProvider}. Errors: {Errors}",
                               appSpecificTokenName, userId, appSpecificLoginProvider, string.Join(", ", tokenStorageResult.Errors.Select(e => e.Description)));
                            // Non-critical error, usually doesn't need to stop registration.
                        }
                    }
                    else
                    {
                        _logger.LogWarning("Failed to generate custom token for purpose '{TokenPurpose}' and provider '{TokenProvider}' for user {UserId}.",
                            tokenPurpose, identityTokenProvider, userId);
                    }
                    // *** END OF CUSTOM TOKEN GENERATION ***

                    // Explicitly save changes for UserWallet and any other non-Identity entities
                    // Identity operations (CreateAsync, AddToRoleAsync, SetAuthenticationTokenAsync) often call SaveChanges for their part.
                    // Calling it once more ensures all related data is committed.
                    try
                    {
                        await _context.SaveChangesAsync();
                        _logger.LogInformation("Successfully saved UserWallet and other context changes for user {UserId}.", userId);
                    }
                    catch (DbUpdateException dbEx)
                    {
                        _logger.LogError(dbEx, "Database error saving UserWallet or other context changes for user {UserId}.", userId);
                        // Potentially add a ModelState error if this is critical
                        // ModelState.AddModelError(string.Empty, "An error occurred setting up your account resources.");
                        // return Page(); // Or proceed with registration confirmation but log the issue.
                    }


                    if (_userManager.Options.SignIn.RequireConfirmedAccount)
                    {
                        return RedirectToPage("RegisterConfirmation", new { email = Input.Email, returnUrl = returnUrl });
                    }
                    else
                    {
                        // This path is taken if RequireConfirmedAccount is false
                        await _signInManager.SignInAsync(user, isPersistent: false);
                        _logger.LogInformation("User '{Email}' signed in without email confirmation.", Input.Email);
                        return LocalRedirect(returnUrl);
                    }
                }

                // If user creation failed, add errors to ModelState
                foreach (var error in result.Errors)
                {
                    ModelState.AddModelError(string.Empty, error.Description);
                }
            }

            // If we got this far, something failed (e.g., ModelState was initially invalid, or user creation failed)
            return Page();
        }
        private ApplicationUser CreateUser()
        {
            try
            {
                return Activator.CreateInstance<ApplicationUser>();
            }
            catch
            {
                throw new InvalidOperationException($"Can't create an instance of '{nameof(ApplicationUser)}'. " +
                    $"Ensure that '{nameof(ApplicationUser)}' is not an abstract class and has a parameterless constructor, or alternatively " +
                    $"override the register page in /Areas/Identity/Pages/Account/Register.cshtml");
            }
        }

        private IUserEmailStore<ApplicationUser> GetEmailStore()
        {
            if (!_userManager.SupportsUserEmail)
            {
                throw new NotSupportedException("The default UI requires a user store with email support.");
            }
            return (IUserEmailStore<ApplicationUser>)_userStore;
        }
    }
}