console.log("site.js: Script loaded.");

function siteShowToast(message, type = 'info') {
    const containerId = 'toast-container';
    let toastContainer = document.getElementById(containerId);
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = containerId;
        // Basic styling from previous example, ensure it's sufficient or in global CSS
        toastContainer.style.position = 'fixed'; toastContainer.style.top = '20px'; toastContainer.style.right = '20px';
        toastContainer.style.zIndex = '1055'; toastContainer.style.display = 'flex';
        toastContainer.style.flexDirection = 'column'; toastContainer.style.gap = '10px';
        document.body.appendChild(toastContainer);
    }
    const toast = document.createElement('div');
    toast.className = `toast-message toast-${type}`;
    toast.style.padding = '10px 15px'; toast.style.borderRadius = '5px'; toast.style.color = 'white';
    toast.style.opacity = '0'; toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
    toast.style.minWidth = '250px'; toast.style.boxShadow = '0 2px 10px rgba(0,0,0,0.2)';
    if (type === 'success') toast.style.backgroundColor = '#198754';
    else if (type === 'error') toast.style.backgroundColor = '#dc3545';
    else if (type === 'warning') { toast.style.backgroundColor = '#ffc107'; toast.style.color = '#000'; }
    else toast.style.backgroundColor = '#0dcaf0';

    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '1'; toast.style.transform = 'translateX(0)';
        setTimeout(() => {
            toast.style.opacity = '0'; toast.style.transform = 'translateX(100%)';
            setTimeout(() => toast.remove(), 350);
        }, 5000);
    }, 100);
}

function siteGetCsrfToken() {
    const tokenInput = document.querySelector('input[name="__RequestVerificationToken"]');
    return tokenInput ? tokenInput.value : null;
}

const SiteLayoutManager = (function () {
    const WALLET_API_URL = '/api/WalletApi';
    let isUserAuthenticated = false;
    let isUserAdmin = false;

    async function siteFetchData(url, options = {}) {
        const fetchOptions = { ...options };
        fetchOptions.headers = { ...(options.headers || {}) };

        if (fetchOptions.method && fetchOptions.method.toUpperCase() !== 'GET' && fetchOptions.method.toUpperCase() !== 'HEAD') {
            fetchOptions.headers['Content-Type'] = 'application/json';
            const csrf = siteGetCsrfToken();
            if (csrf) {
                fetchOptions.headers['RequestVerificationToken'] = csrf;
            } else {
                console.warn("CSRF token not found for siteFetchData POST/PUT request.");
            }
        }

        try {
            const response = await fetch(url, fetchOptions);
            const responseText = await response.text();
            let responseData;

            if (!response.ok) {
                let errorMsg = `HTTP error ${response.status}`;
                try { if (responseText) responseData = JSON.parse(responseText); errorMsg = responseData?.message || errorMsg; } catch (e) { }
                console.error(`siteFetchData error for ${url}: ${errorMsg}`);
                throw new Error(errorMsg);
            }

            if (!responseText) return { success: true, data: null, message: "Operation successful (no content)." };

            responseData = JSON.parse(responseText);
            if (!responseData.success) {
                console.error(`siteFetchData API error for ${url}: ${responseData.message}`);
                throw new Error(responseData.message || 'API operation failed');
            }
            return responseData; // Returns { success, data, message }
        } catch (error) {
            console.error("Exception in siteFetchData:", error);
            siteShowToast(error.message || "A network error occurred in layout data fetch.", "error");
            throw error;
        }
    }

    async function updateCoinBalance() {
        if (isUserAuthenticated) {
            const coinBalanceSpan = document.getElementById('layoutUserCoins');
            if (coinBalanceSpan) {
                try {
                    const apiResponse = await siteFetchData(`${WALLET_API_URL}/GetWalletSummary`);
                    if (apiResponse.success && apiResponse.data && typeof apiResponse.data.novelCoins !== 'undefined') {
                        coinBalanceSpan.textContent = apiResponse.data.novelCoins;
                    } else {
                        coinBalanceSpan.textContent = "N/A";
                        console.warn("Could not update coin balance from API:", apiResponse?.message);
                    }
                } catch (error) {
                    // Error already shown by siteFetchData
                    if (coinBalanceSpan) coinBalanceSpan.textContent = "Err";
                }
            }
        }
    }

    function updateUserInfoInNavbar() {
        if (window.authInfo && window.authInfo.isAuthenticated) {
            const displayNameEl = document.getElementById('layoutUserDisplayName');
            const profileImageEl = document.getElementById('layoutUserProfileImage');

            if (displayNameEl && window.authInfo.userDisplayName) {
                displayNameEl.textContent = window.authInfo.userDisplayName;
            } else if (displayNameEl) {
                displayNameEl.textContent = "User"; // Fallback display name
            }

            if (profileImageEl && window.authInfo.userProfileImage) {
                profileImageEl.src = window.authInfo.userProfileImage;
                profileImageEl.onerror = function () { // Fallback if actual image fails to load
                    this.src = '/images/default-avatar.png';
                    this.onerror = null; // Prevent infinite loop if default also fails
                };
            } else if (profileImageEl) {
                profileImageEl.src = '/images/default-avatar.png'; // Default if no image in authInfo
            }
        }
    }



    function setupAdminPanelLink() {
        const adminLinkLi = document.getElementById('layoutAdminPanelLink');
        if (adminLinkLi) {
            if (isUserAdmin) {
                adminLinkLi.style.display = 'list-item';
            } else {
                adminLinkLi.style.display = 'none';
            }
        }
    }

    function setupGlobalRedeemForm() {
        const form = document.getElementById('globalLayoutRedeemPromoCodeForm');
        const messagesDiv = document.getElementById('globalLayoutRedeemMessagesModal');
        const submitButton = document.getElementById('globalRedeemSubmitButton');

        if (form && submitButton) {
            form.addEventListener('submit', async function (e) {
                e.preventDefault();
                if (!isUserAuthenticated) {
                    siteShowToast("Please log in to redeem a code.", "warning");
                    return;
                }

                const promoCodeInput = this.elements['promoCode'];
                const promoCode = promoCodeInput.value.trim();
                const originalButtonHTML = submitButton.innerHTML;

                if (!promoCode) {
                    if (messagesDiv) messagesDiv.innerHTML = `<div class="alert alert-warning alert-sm p-2">Please enter a promo code.</div>`;
                    else siteShowToast("Please enter a promo code.", "warning");
                    return;
                }

                submitButton.disabled = true;
                submitButton.innerHTML = `<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Redeeming...`;
                if (messagesDiv) messagesDiv.innerHTML = '';

                try {
                    const apiResponse = await siteFetchData(`${WALLET_API_URL}/RedeemPromoCode`, {
                        method: 'POST',
                        body: JSON.stringify({ promoCode })
                    });

                    if (messagesDiv) messagesDiv.innerHTML = `<div class="alert alert-success alert-sm p-2">${apiResponse.message || "Code redeemed successfully!"}</div>`;
                    else siteShowToast(apiResponse.message || "Code redeemed successfully!", 'success');

                    promoCodeInput.value = '';
                    updateCoinBalance();

                    setTimeout(() => {
                        const modalEl = document.getElementById('redeemCodeModalGlobal');
                        if (modalEl) {
                            const modalInstance = bootstrap.Modal.getInstance(modalEl);
                            if (modalInstance) modalInstance.hide();
                        }
                        if (messagesDiv) messagesDiv.innerHTML = '';
                    }, 2000);

                } catch (error) {
                    if (messagesDiv) messagesDiv.innerHTML = `<div class="alert alert-danger alert-sm p-2">${error.message || "An error occurred."}</div>`;
                    // No need for siteShowToast here if siteFetchData handled it
                } finally {
                    submitButton.disabled = false;
                    submitButton.innerHTML = originalButtonHTML;
                }
            });
        }
    }

    function init() {
        console.log("SiteLayoutManager: init() called.");
        // ... (getCsrfToken, toast container check) ...

        if (window.authInfo) { // Ensure authInfo exists before trying to use its properties
            isUserAuthenticated = window.authInfo.isAuthenticated;
            isUserAdmin = window.authInfo.isAdmin;

            if (isUserAuthenticated) {
                updateCoinBalance();
            }
            updateUserInfoInNavbar(); // Call this to update image and name
            setupAdminPanelLink();
            setupGlobalRedeemForm();
        } else {
            console.warn("SiteLayoutManager: window.authInfo not available at init for user-specific updates.");
        }
    }

    return {
        init: init,
        updateCoinBalance: updateCoinBalance
    };
})();