console.log("WalletViewManager.js: Script loaded."); // SCRIPT LOAD CHECK
const WalletViewManager = (function () {
    console.log("WalletViewManager: IIFE executed."); // IIFE EXECUTION CHECK
    const API_BASE_URL = '/api/WalletApi';
    let csrfToken = null;
    let stripe = null;
    let cardElement = null;
    let currentStripeClientSecret = null; // To hold client secret for Stripe payment
    let currentPendingPaymentDetails = null; // To hold details for ConfirmClientPayment

    function getCsrfToken() {
        if (!csrfToken) {
            const tokenInput = document.querySelector('input[name="__RequestVerificationToken"]');
            if (tokenInput) csrfToken = tokenInput.value;
            else console.warn('CSRF token not found for WalletViewManager.');
        }
        return csrfToken;
    }
    function showToast(message, type = 'info') {
        const toastContainer = document.getElementById('toast-container') || createToastContainer();
        const toast = document.createElement('div');
        toast.className = `toast-message toast-${type}`;
        toast.textContent = message;
        toastContainer.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('show');
            setTimeout(() => {
                toast.classList.remove('show');
                setTimeout(() => toast.remove(), 300); // Delay before removing from DOM
            }, 3000);
        }, 100);
    }
    function createToastContainer() {
        const container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
        return container;
    }
    async function fetchData(url, incomingOptions = {}) {
        const options = { ...incomingOptions };
        options.headers = { ...options.headers };

        if (options.method && options.method.toUpperCase() !== 'GET' && options.method.toUpperCase() !== 'HEAD') {
            options.headers['Content-Type'] = 'application/json';
            options.headers['RequestVerificationToken'] = getCsrfToken();
        }

        console.log(`fetchData: Final options for fetch to ${url}:`, JSON.stringify(options));
        let errorAlreadyToasted = false; // Flag to prevent double toasting

        try {
            const response = await fetch(url, options);
            const responseText = await response.text();
            console.log(`Fetch ${url} Status: ${response.status}, Response Text: ${responseText.substring(0, 500)}...`);

            let responseData;
            let errorMessage = null;

            if (!response.ok) {
                errorMessage = `HTTP error! Status: ${response.status}.`;
                try {
                    if (responseText) {
                        const parsedError = JSON.parse(responseText);
                        errorMessage = parsedError?.message || errorMessage;
                    }
                } catch (e) { /* Response was not JSON */ }
                showToast(errorMessage, 'error');
                errorAlreadyToasted = true; // Mark that we've shown a toast for this error
                throw new Error(errorMessage);
            }

            if (!responseText) {
                return { success: true, data: null, message: "Operation successful (no content)." };
            }

            try {
                responseData = JSON.parse(responseText);
            } catch (e) {
                console.error("Failed to parse JSON response from OK request:", e, "Raw text:", responseText);
                showToast("Received an invalid format from the server.", "error");
                errorAlreadyToasted = true;
                throw new Error("Invalid response format from server.");
            }

            if (responseData && typeof responseData.success === 'boolean' && !responseData.success) {
                errorMessage = responseData.message || `API operation failed for ${url}.`;
                console.error('API Error (success:false):', responseData);
                showToast(errorMessage, 'error');
                errorAlreadyToasted = true;
                throw new Error(errorMessage);
            }
            return responseData;

        } catch (error) {
            console.error(`Outer Catch in fetchData for ${url}:`, error);
            if (!errorAlreadyToasted) { // Only toast if not already handled
                showToast(error.message || 'A network or processing error occurred.', 'error');
            }
            throw error;
        }
    }
    function formatDate(dateStr, options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) { /* ... */
        if (!dateStr) return 'N/A';
        return new Date(dateStr).toLocaleDateString(undefined, options);
    }
    function renderPagination(containerId, pagedData, loadFunction, ...args) {
        const container = document.getElementById(containerId);
        const pageInfoContainer = document.getElementById(containerId.replace('Pagination', 'PageInfo'));

        if (!container) { console.warn("Pagination container not found:", containerId); return; }
        container.innerHTML = '';
        if (pageInfoContainer) pageInfoContainer.innerHTML = '';

        if (!pagedData || !pagedData.items || pagedData.totalPages <= 1) {
            if (pageInfoContainer) pageInfoContainer.innerHTML = (pagedData && pagedData.totalCount === 0) ? 'No items found.' : ''; // Check totalCount for "No items"
            return;
        }

        const { pageNumber, totalPages } = pagedData;

        const createPageLink = (pageNum, text, isDisabled = false, isActive = false) => {
            const li = document.createElement('li');
            li.className = `page-item ${isDisabled ? 'disabled' : ''} ${isActive ? 'active' : ''}`;
            const a = document.createElement('a');
            a.className = 'page-link';
            a.href = '#';
            a.textContent = text;
            if (!isDisabled) {
                a.addEventListener('click', (e) => {
                    e.preventDefault();
                    loadFunction(pageNum, ...args);
                });
            }
            li.appendChild(a);
            return li;
        };
        container.appendChild(createPageLink(pageNumber - 1, 'Previous', pageNumber === 1));
        let startPage = Math.max(1, pageNumber - 2);
        let endPage = Math.min(totalPages, pageNumber + 2);
        if (pageNumber <= 3) endPage = Math.min(totalPages, 5);
        if (pageNumber >= totalPages - 2) startPage = Math.max(1, totalPages - 4);
        for (let i = startPage; i <= endPage; i++) {
            container.appendChild(createPageLink(i, i.toString(), false, i === pageNumber));
        }
        container.appendChild(createPageLink(pageNumber + 1, 'Next', pageNumber === totalPages));
        if (pageInfoContainer) pageInfoContainer.textContent = `Page ${pageNumber} of ${totalPages} (${pagedData.totalCount} items)`;
    }
    function escapeHtml(unsafe) {
        if (unsafe === null || typeof unsafe === 'undefined') return '';
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "'");
    }


    // --- Wallet Index Page ---
    async function loadWalletIndexPage() {
        try {
            const [walletSummaryResponse, recentTransactionsResponse, activeSubscriptionsResponse] = await Promise.all([
                fetchData(`${API_BASE_URL}/GetWalletSummary`),
                fetchData(`${API_BASE_URL}/GetRecentTransactions?page=1`),
                fetchData(`${API_BASE_URL}/GetActiveSubscriptions?page=1`)
            ]);

            // Check success and get the 'data' part from each response
            if (!walletSummaryResponse || !walletSummaryResponse.success || !walletSummaryResponse.data) {
                throw new Error("Failed to load wallet summary.");
            }
            populateWalletSummary(walletSummaryResponse.data); // Pass the actual data object

            if (recentTransactionsResponse && recentTransactionsResponse.success && recentTransactionsResponse.data) {
                populateRecentTransactions(recentTransactionsResponse.data);
            } else {
                console.warn("Recent transactions data missing or call failed.");
                // Optionally display "Could not load transactions" in the UI
                const tbody = document.getElementById('recentTransactionsBody');
                if (tbody) tbody.innerHTML = '<tr><td colspan="4" class="text-center text-danger p-3">Could not load transactions.</td></tr>';
            }

            if (activeSubscriptionsResponse && activeSubscriptionsResponse.success && activeSubscriptionsResponse.data) {
                populateActiveSubscriptions(activeSubscriptionsResponse.data);
            } else {
                console.warn("Active subscriptions data missing or call failed.");
                const container = document.getElementById('activeSubscriptionsList');
                if (container) container.innerHTML = '<div class="list-group-item bg-dark text-light text-center text-danger p-3">Could not load subscriptions.</div>';
            }

            setupWalletIndexEventListeners();

        } catch (error) {
            console.error("Error loading wallet index page:", error);
            const container = document.querySelector('.container.my-4');
            if (container) container.innerHTML = '<p class="text-danger text-center">Failed to load wallet details. Please refresh or try again later.</p>';
        }
    }

    function populateWalletSummary(walletData) {
        console.log("Populating Wallet Summary with:", walletData); // DEBUG
        const coinsEl = document.getElementById('walletCoins');
        const updatedEl = document.getElementById('walletLastUpdated');
        if (coinsEl) coinsEl.textContent = walletData.novelCoins;
        if (updatedEl) updatedEl.textContent = `Last updated: ${formatDate(walletData.lastUpdated)}`;
    }

    function populateRecentTransactions(pagedTransactions) {
        console.log("Populating Recent Transactions with:", pagedTransactions); // DEBUG
        const tbody = document.getElementById('recentTransactionsBody');
        const paginationContainer = document.getElementById('recentTransactionsPagination'); // Add this ID to your Index.cshtml
        const pageInfoContainer = document.getElementById('recentTransactionsPageInfo');   // Add this ID

        if (!tbody) { console.error("Recent transactions table body not found."); return; }
        tbody.innerHTML = '';
        if (pagedTransactions && pagedTransactions.items && pagedTransactions.items.length > 0) {
            pagedTransactions.items.forEach(t => {
                let typeBadge = `<span class="badge bg-secondary">Other</span>`;
                switch (t.type) {
                    case 0: typeBadge = `<span class="badge bg-success">Purchase</span>`; break;
                    case 1: typeBadge = `<span class="badge bg-warning text-dark">Spend</span>`; break;
                    case 2: typeBadge = `<span class="badge bg-info">Refund</span>`; break;
                    case 3: typeBadge = `<span class="badge bg-primary">Bonus</span>`; break;
                    case 4: typeBadge = `<span class="badge bg-danger">Expired</span>`; break;
                }
                const amountClass = (t.type === 0 || t.type === 2 || t.type === 3) ? 'text-success' : 'text-danger';
                const amountPrefix = (t.type === 0 || t.type === 2 || t.type === 3) ? '+' : '-';
                tbody.innerHTML += `
                    <tr>
                        <td>${formatDate(t.createdAt, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                        <td>${typeBadge}</td>
                        <td><span class="${amountClass}">${amountPrefix}${t.amount}</span></td>
                        <td>${escapeHtml(t.description) || ''}</td>
                    </tr>`;
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center p-3">No recent transactions.</td></tr>';
        }
        if (paginationContainer) renderPagination(paginationContainer.id, pagedTransactions, loadRecentTransactionsForIndex);
    }
    async function loadRecentTransactionsForIndex(page) {
        try {
            const apiResponse = await fetchData(`${API_BASE_URL}/GetRecentTransactions?page=${page}`);
            if (apiResponse && apiResponse.success && apiResponse.data) {
                populateRecentTransactions(apiResponse.data);
            } else {
                console.error("Failed to fetch recent transactions for page " + page, apiResponse);
                // Potentially update UI to show error for this specific section
            }
        } catch (error) {
            showToast("Failed to load more transactions.", "error");
        }
    }


    function populateActiveSubscriptions(pagedSubscriptions) {
        console.log("Populating Active Subscriptions with:", pagedSubscriptions); // DEBUG
        const container = document.getElementById('activeSubscriptionsList');
        const paginationContainer = document.getElementById('activeSubscriptionsPagination'); // Add this ID
        const pageInfoContainer = document.getElementById('activeSubscriptionsPageInfo');   // Add this ID

        if (!container) { console.error("Active subscriptions container not found."); return; }
        container.innerHTML = '';
        if (pagedSubscriptions && pagedSubscriptions.items && pagedSubscriptions.items.length > 0) {
            pagedSubscriptions.items.forEach(p => {
                container.innerHTML += `
                    <div class="list-group-item bg-dark text-light d-flex justify-content-between align-items-center">
                        <div>
                            <h6 class="mb-1"><a href="/Novel/Index/${p.novelId}" class="text-info">${escapeHtml(p.novelTitle)}</a></h6>
                            <small class="text-muted">Expires: ${formatDate(p.expiryDate)}</small>
                        </div>
                        <div><span class="badge bg-primary rounded-pill">${Math.max(0, p.daysRemaining.toFixed(0))} days left</span></div>
                    </div>`;
            });
        } else {
            container.innerHTML = `
                <div class="list-group-item bg-dark text-light text-center py-4">
                    <i class="bi bi-book display-4 text-muted"></i>
                    <p class="mt-3 text-muted">You don't have any active subscriptions.</p>
                    <a href="/Home/Search" class="btn btn-outline-primary">Browse Novels</a>
                </div>`;
        }
        if (paginationContainer) renderPagination(paginationContainer.id, pagedSubscriptions, loadActiveSubscriptionsForIndex);
    }
    async function loadActiveSubscriptionsForIndex(page) {
        try {
            const apiResponse = await fetchData(`${API_BASE_URL}/GetActiveSubscriptions?page=${page}`);
            if (apiResponse && apiResponse.success && apiResponse.data) {
                populateActiveSubscriptions(apiResponse.data);
            } else {
                console.error("Failed to fetch active subscriptions for page " + page, apiResponse);
            }
        } catch (error) {
            showToast("Failed to load more subscriptions.", "error");
        }
    }
    let walletIndexEventListenersAttached = false;
    function setupWalletIndexEventListeners() {
        if (walletIndexEventListenersAttached) {
            console.log("Wallet Index event listeners already attached. Skipping.");
            return;
        }
        const redeemForm = document.getElementById('redeemPromoCodeForm');
        if (redeemForm) {
            redeemForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const promoCodeInput = redeemForm.elements['promoCode'];
                const promoCode = promoCodeInput.value.trim();
                if (!promoCode) {
                    showToast("Please enter a promo code.", "warning"); // Toast for client-side validation
                    return;
                }

                const submitButton = redeemForm.querySelector('button[type="submit"]');
                const originalButtonHTML = submitButton.innerHTML;
                submitButton.disabled = true;
                submitButton.innerHTML = `<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Redeeming...`;

                // Clear any previous on-page messages for this specific form
                const messagesDiv = document.getElementById('redeemMessagesOnIndexPage'); // Assuming you have this div
                if (messagesDiv) messagesDiv.innerHTML = '';


                try {
                    const apiResponse = await fetchData(`${API_BASE_URL}/RedeemPromoCode`, {
                        method: 'POST',
                        body: JSON.stringify({ promoCode })
                    });

                    // fetchData will throw an error if apiResponse.success is false,
                    // and it will have already shown a toast for that error.
                    // So, if we reach here, it means apiResponse.success was true.
                    showToast(apiResponse.message || "Code redeemed successfully!", 'success');
                    promoCodeInput.value = '';
                    loadWalletIndexPage(); // Refresh wallet data to show new balance

                } catch (error) {
                    // Error was already toasted by fetchData.
                    // We don't need to show another toast here.
                    // If you had a specific on-page message div you wanted to clear or update, you could.
                    // But for just a toast, fetchData handles it.
                    console.error("Redeem promo code operation failed (error already toasted by fetchData):", error.message);
                    // const messagesDiv = document.getElementById('redeemMessagesOnIndexPage');
                    // if(messagesDiv) messagesDiv.innerHTML = `<div class="alert alert-danger mt-2">${error.message || "Failed to redeem code."}</div>`; // REMOVE THIS IF YOU ONLY WANT TOASTS
                } finally {
                    submitButton.disabled = false;
                    submitButton.innerHTML = originalButtonHTML;
                }
            });
        }
        walletIndexEventListenersAttached = true;
        console.log("Wallet Index event listeners attached.");
    }

    // --- Purchase Coins Page ---
    async function loadPurchaseCoinsPage() {
        const loadingEl = document.getElementById('loadingPurchaseOptions');
        const contentEl = document.getElementById('purchaseOptionsContent');
        try {
            if (loadingEl) loadingEl.style.display = 'block';
            if (contentEl) contentEl.style.display = 'none';

            const apiResponse = await fetchData(`${API_BASE_URL}/GetCoinPurchaseOptions`); // apiResponse is {success, data, message}

            // Check the structure of apiResponse and the nested data
            if (!apiResponse || typeof apiResponse.success !== 'boolean') {
                console.error("loadPurchaseCoinsPage: fetchData returned unexpected structure:", apiResponse);
                throw new Error("Invalid response structure from server.");
            }

            if (!apiResponse.success || !apiResponse.data) {
                console.error("loadPurchaseCoinsPage: API call was not successful or data is missing.", apiResponse);
                throw new Error(apiResponse.message || "Failed to retrieve coin purchase options.");
            }

            // Now, apiResponse.data is your CoinPurchaseOptionsPayload
            const purchaseOptionsData = apiResponse.data;
            console.log("loadPurchaseCoinsPage: Successfully fetched purchase options:", purchaseOptionsData);

            populatePurchaseCoinsView(purchaseOptionsData);
            setupPurchaseCoinsEventListeners(purchaseOptionsData.pricingTiers, purchaseOptionsData.currentUserCoins);

            if (loadingEl) loadingEl.style.display = 'none';
            if (contentEl) contentEl.style.display = 'block';

        } catch (error) {
            console.error("Error in loadPurchaseCoinsPage:", error); // Log the actual error
            if (loadingEl) loadingEl.innerHTML = `<p class="text-danger text-center">${error.message || 'Failed to load coin purchase options.'}</p>`;
            if (contentEl) contentEl.style.display = 'none';
        }
    }

    function populatePurchaseCoinsView(data) {
        const packages = [5, 10, 50, 100];
        const pricingTiers = data.pricingTiers.sort((a, b) => a.minimumAmount - b.minimumAmount);
        const basePrice = pricingTiers.length > 0 ? pricingTiers[0].pricePerCoin : 1000;

        const getPricePerCoin = (amount) => {
            let tier = pricingTiers.filter(t => t.minimumAmount <= amount).pop(); // Get highest applicable tier
            return tier ? tier.pricePerCoin : basePrice;
        };
        const getDiscountPercentage = (amount) => {
            const actualPrice = getPricePerCoin(amount);
            const discount = basePrice > 0 ? (1 - actualPrice / basePrice) * 100 : 0;
            return discount.toFixed(1);
        };
        const bestValuePackage = packages.length ? packages.sort((a, b) => parseFloat(getDiscountPercentage(b)) - parseFloat(getDiscountPercentage(a)))[0] : 0;


        const packagesContainer = document.getElementById('coinPackagesContainer');
        if (packagesContainer) {
            packagesContainer.innerHTML = '';
            packages.forEach(amount => {
                const pricePerCoin = getPricePerCoin(amount);
                const totalPrice = amount * pricePerCoin;
                const discountPercent = getDiscountPercentage(amount);
                const isBestValue = amount === bestValuePackage;
                packagesContainer.innerHTML += `
                    <div class="coin-package" data-amount="${amount}" style="cursor:pointer; width: 160px; flex: 0 0 auto;">
                        <div class="card bg-dark h-100 ${isBestValue ? "border-primary shadow-lg" : "border-secondary"} text-center p-3">
                            ${isBestValue ? '<div class="position-absolute top-0 end-0 p-1 mt-1 me-1"><span class="badge bg-warning text-dark">Best Value</span></div>' : ''}
                            <div class="mb-2"><i class="bi bi-coin text-warning fs-2"></i></div>
                            <h5 class="text-white mb-1">${amount} Coins</h5>
                            <p class="text-muted mb-2 small">${parseFloat(discountPercent) > 0.09 ? `${discountPercent}% Discount` : 'Regular Price'}</p>
                            <p class="mb-0 text-primary fw-bold fs-5">${totalPrice.toLocaleString()} VND</p>
                        </div>
                    </div>`;
            });
        }

        const pricingInfoUl = document.getElementById('pricingTiersInfo');
        if (pricingInfoUl) {
            pricingInfoUl.innerHTML = '';
            pricingTiers.forEach((tier, index) => {
                const nextTier = pricingTiers[index + 1];
                const rangeDesc = nextTier ? `${tier.minimumAmount}-${nextTier.minimumAmount - 1}` : `${tier.minimumAmount}+`;
                const discount = getDiscountPercentage(tier.minimumAmount);
                pricingInfoUl.innerHTML += `
                    <li class="mb-2 text-light">
                        <i class="bi bi-check-circle-fill text-success me-2"></i>
                        ${rangeDesc} coins: ${tier.pricePerCoin.toLocaleString()} VND each
                        ${parseFloat(discount) > 0.09 ? `<span class="text-warning">(${discount}% discount)</span>` : ''}
                    </li>`;
            });
        }
        const amountInput = document.getElementById('amount');
        if (amountInput) amountInput.value = data.defaultAmount;

        const currentUserCoinBalanceEl = document.getElementById('currentUserCoinBalance');
        if (currentUserCoinBalanceEl) {
            currentUserCoinBalanceEl.textContent = data.currentUserCoins;
        }
    }

    function setupPurchaseCoinsEventListeners(pricingTiers, currentUserCoins) {
        const amountInput = document.getElementById('amount');
        const totalPriceEl = document.getElementById('totalPrice');
        const form = document.getElementById('purchaseCoinsFormApi');

        const basePrice = pricingTiers.length > 0 ? pricingTiers.sort((a, b) => a.minimumAmount - b.minimumAmount)[0].pricePerCoin : 1000;
        const getPricePerCoin = (amount) => {
            let tier = [...pricingTiers].sort((a, b) => b.minimumAmount - a.minimumAmount).find(t => t.minimumAmount <= amount);
            return tier ? tier.pricePerCoin : basePrice;
        };

        function updatePriceEstimate() {
            const amount = parseInt(amountInput.value) || 0;
            if (amount > 0) {
                const price = amount * getPricePerCoin(amount);
                totalPriceEl.textContent = price.toLocaleString();
            } else {
                totalPriceEl.textContent = '0';
            }
        }
        if (amountInput && totalPriceEl) {
            amountInput.addEventListener('input', updatePriceEstimate);
            updatePriceEstimate();
        }

        document.querySelectorAll('.coin-package').forEach(pkg => {
            pkg.addEventListener('click', function () {
                const amount = this.dataset.amount;
                if (amountInput) {
                    amountInput.value = amount;
                    updatePriceEstimate();
                    document.querySelectorAll('.coin-package .card').forEach(c => { c.classList.remove('border-primary', 'shadow-lg'); c.classList.add('border-secondary'); });
                    this.querySelector('.card').classList.remove('border-secondary');
                    this.querySelector('.card').classList.add('border-primary', 'shadow-lg');
                }
            });
        });

        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const purchaseButton = form.querySelector('button[type="submit"]');
                purchaseButton.disabled = true;
                purchaseButton.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Processing...`;

                const amount = parseInt(form.elements['amount'].value);
                const paymentMethodValue = form.elements['paymentMethod'].value;
                const paymentMethod = parseInt(paymentMethodValue); // Convert string value to int for enum

                if (isNaN(amount) || amount <= 0) {
                    showToast("Please enter a valid amount.", "warning");
                    purchaseButton.disabled = false;
                    purchaseButton.innerHTML = `<i class="bi bi-credit-card me-2"></i>Purchase Coins`;
                    return;
                }
                if (isNaN(paymentMethod)) {
                    showToast("Please select a valid payment method.", "warning");
                    purchaseButton.disabled = false;
                    purchaseButton.innerHTML = `<i class="bi bi-credit-card me-2"></i>Purchase Coins`;
                    return;
                }


                try {
                    const result = await fetchData(`${API_BASE_URL}/InitiateCoinPurchase`, {
                        method: 'POST',
                        body: JSON.stringify({ amount, paymentMethod })
                    });

                    currentPendingPaymentDetails = result.pendingPaymentDetails; // Store for ConfirmClientPayment
                    // Store in sessionStorage for Stripe/Bank transfer views if they are separate pages
                    if (result.pendingPaymentDetails) {
                        sessionStorage.setItem(`pendingPayment_${result.transactionReference}`, JSON.stringify(result.pendingPaymentDetails));
                    }


                    if (result.redirectUrl) {
                        window.location.href = result.redirectUrl;
                    } else if (result.clientSecret) { // Stripe
                        // Navigate to ConfirmCreditCardPayment view, JS there will use clientSecret
                        // Pass necessary info via query params or rely on JS to fetch it if Confirm page is also API driven
                        window.location.href = `/Wallet/ConfirmCreditCardPayment?ref=${result.transactionReference}&amount=${result.coinsToPurchase}&totalPrice=${result.totalPrice}`;
                    } else if (result.bankDetails) { // Bank Transfer
                        window.location.href = `/Wallet/BankTransferInstructions?ref=${result.transactionReference}&amount=${result.coinsToPurchase}&totalPrice=${result.totalPrice}`;
                    } else {
                        showToast(result.message || "Purchase initiated. Follow further instructions.", 'info');
                        // No redirect but success, might be an issue or specific flow
                        purchaseButton.disabled = false;
                        purchaseButton.innerHTML = `<i class="bi bi-credit-card me-2"></i>Purchase Coins`;
                    }
                } catch (error) {
                    /* error already handled by fetchData toast */
                    purchaseButton.disabled = false;
                    purchaseButton.innerHTML = `<i class="bi bi-credit-card me-2"></i>Purchase Coins`;
                }
            });
        }
    }

    // --- My Library Page ---
    async function loadMyLibraryPage(page = 1, sortOrder = currentLibrarySortOrder, searchTerm = currentLibrarySearchTerm) {
        console.log(`loadMyLibraryPage: Called for page ${page}, sort: ${sortOrder}, search: "${searchTerm}"`);
        currentLibrarySortOrder = sortOrder; // Update module-level state
        currentLibrarySearchTerm = searchTerm; // Update module-level state

        try {
            const apiUrl = `${API_BASE_URL}/GetMyLibrary?page=${page}&sortOrder=${encodeURIComponent(sortOrder)}&searchString=${encodeURIComponent(searchTerm)}`;
            const apiResponse = await fetchData(apiUrl);

            if (!apiResponse || !apiResponse.success || !apiResponse.data || apiResponse.data.items === undefined) {
                console.error("loadMyLibraryPage: Invalid API response", apiResponse);
                throw new Error("Failed to retrieve library data.");
            }

            console.log("loadMyLibraryPage: API data received:", apiResponse.data);
            populateMyLibraryView(apiResponse.data); // Populates the items
            renderPagination('myLibraryPagination', apiResponse.data, loadMyLibraryPage, sortOrder, searchTerm); // Sets up pagination to call itself
            setupMyLibraryEventListeners(apiResponse.data); // Re-attach/setup listeners for newly rendered items (like refund buttons)

        } catch (error) {
            console.error("Error in loadMyLibraryPage:", error);
            const container = document.getElementById('myLibraryContainer');
            if (container) container.innerHTML = '<p class="text-danger text-center">Failed to load your library. Please try again.</p>';

            const paginationControls = document.getElementById('myLibraryPagination');
            const pageInfoContainer = document.getElementById('myLibraryPageInfo');
            if (paginationControls) paginationControls.innerHTML = '';
            if (pageInfoContainer) pageInfoContainer.innerHTML = '';
        }
    }
    function populateMyLibraryView(pagedPurchases) {
        console.log("populateMyLibraryView: Data received:", pagedPurchases);
        const container = document.getElementById('myLibraryContainer');
        const noPurchasesAlert = document.getElementById('noPurchasesInfo');

        if (!container) { console.error("#myLibraryContainer NOT FOUND."); return; }
        container.innerHTML = ''; // Clear previous items, including spinner if it was inside

        if (!pagedPurchases || !pagedPurchases.items || pagedPurchases.items.length === 0) {
            console.log("populateMyLibraryView: No purchases to display.");
            if (noPurchasesAlert) noPurchasesAlert.style.display = 'block';
            else container.innerHTML = '<div class="col-12"><div class="alert alert-info text-center">You have no active novel purchases.</div></div>';
            return;
        }
        if (noPurchasesAlert) noPurchasesAlert.style.display = 'none';

        const row = document.createElement('div');
        row.className = 'row';
        container.appendChild(row);
        console.log(`populateMyLibraryView: Rendering ${pagedPurchases.items.length} purchases.`);

        pagedPurchases.items.forEach(purchase => {
            console.log("Rendering purchase:", purchase);
            // Ensure daysRemaining is a number for toFixed
            const daysRemaining = (typeof purchase.daysRemaining === 'number') ? Math.max(0, purchase.daysRemaining.toFixed(0)) : 'N/A';

            row.innerHTML += `
            <div class="col-md-6 col-lg-4 mb-4">
                <div class="card h-100 shadow">
                    <img src="${purchase.novelCoverImage || '/images/placeholder-image.png'}" class="card-img-top" alt="${escapeHtml(purchase.novelTitle)}" style="height: 200px; object-fit: cover;">
                    <div class="card-body bg-dark text-light"> <!-- Added bg-dark text-light to card-body -->
                        <h5 class="card-title">${escapeHtml(purchase.novelTitle)}</h5> <!-- Removed text-white, inherits from card-body -->
                        <p class="card-text"><small class="text-muted"><i class="far fa-calendar-alt me-1"></i> Expires: ${formatDate(purchase.expiryDate)}</small></p>
                        <p class="card-text"><span class="badge bg-primary">${daysRemaining} days remaining</span></p>
                    </div>
                    <div class="card-footer bg-blue"> <!-- Card footer usually light for contrast with dark card body -->
                        <div class="d-flex justify-content-between">
                            <a href="/Novel/Chapters/${purchase.novelId}" class="btn btn-primary btn-sm"><i class="fas fa-book-reader me-1"></i> Read</a>
                            <button type="button" class="btn btn-outline-light btn-sm refund-button"
                                    data-purchase-id="${purchase.id}" 
                                    data-novel-title="${escapeHtml(purchase.novelTitle)}"
                                    data-days-remaining="${purchase.daysRemaining}"  @* JS will get this from DTO *@
                                    data-coins-spent="${purchase.coinsSpent}"      @* JS will get this from DTO *@
                                    @* data-purchase-date="${purchase.purchaseDate}" You'll need to add PurchaseDate to NovelPurchaseDto if not there *@
                                    @* data-expiry-date="${purchase.expiryDate}" *@
                                    data-bs-toggle="modal" data-bs-target="#refundModal">
                                <i class="fas fa-undo me-1"></i> Refund
                            </button>
                        </div>
                    </div>
                </div>
            </div>`;
        });
        console.log("populateMyLibraryView: Finished rendering rows.");
    }

    let currentLibrarySortOrder = 'expiry_desc'; // Default sort
    let currentLibrarySearchTerm = '';         // Default search

    // This function is called by init() for the MyLibrary page
    function setupMyLibraryPage() {
        console.log("setupMyLibraryPage called");
        const controlsForm = document.getElementById('myLibraryControlsForm');
        const searchInput = document.getElementById('librarySearchString');
        const sortSelect = document.getElementById('librarySortOrder');
        const resetButton = document.getElementById('resetLibraryControlsButton');

        // Set initial values for controls if they exist from current state
        if (searchInput) searchInput.value = currentLibrarySearchTerm;
        if (sortSelect) sortSelect.value = currentLibrarySortOrder;

        if (controlsForm && searchInput && sortSelect) {
            controlsForm.addEventListener('submit', (e) => {
                e.preventDefault();
                currentLibrarySearchTerm = searchInput.value.trim();
                currentLibrarySortOrder = sortSelect.value;
                console.log(`MyLibrary: Applying search/sort - Term: "${currentLibrarySearchTerm}", Sort: "${currentLibrarySortOrder}"`);
                loadMyLibraryPage(1, currentLibrarySortOrder, currentLibrarySearchTerm);
            });
        } else {
            console.warn("MyLibrary search/sort form controls not found.");
        }

        if (resetButton && searchInput && sortSelect) {
            resetButton.addEventListener('click', () => {
                console.log("MyLibrary: Resetting search/sort.");
                searchInput.value = '';
                sortSelect.value = 'expiry_desc';
                currentLibrarySearchTerm = '';
                currentLibrarySortOrder = 'expiry_desc';
                // const searchTypeHelp = document.getElementById('historySearchTypeHelp'); // Not for MyLibrary
                // if(searchTypeHelp) searchTypeHelp.style.display = 'none';
                loadMyLibraryPage(1, currentLibrarySortOrder, currentLibrarySearchTerm);
            });
        }

        // Initial data load for MyLibrary page
        console.log("MyLibrary: Initial load triggered by setupMyLibraryPage.");
        loadMyLibraryPage(1, currentLibrarySortOrder, currentLibrarySearchTerm);
    }

    let refundFormListenerAttached = false; // Prevent multiple attachments to the modal form
    function setupMyLibraryEventListeners(pagedData) { // pagedData might not be strictly needed here unless for context
        console.log("setupMyLibraryEventListeners called");
        document.querySelectorAll('.refund-button').forEach(button => {
            // Remove existing listener before adding a new one to prevent duplication on re-renders
            const newButton = button.cloneNode(true); // Clone to remove old listeners
            button.parentNode.replaceChild(newButton, button);
            newButton.addEventListener('click', handleRefundButtonClick);
        });

        const refundApiForm = document.getElementById('refundApiForm');
        if (refundApiForm && !refundApiForm.dataset.listenerAttached) { // Attach only once
            refundApiForm.addEventListener('submit', handleRefundFormSubmit);
            refundApiForm.dataset.listenerAttached = 'true';
            console.log("Refund form submit listener attached.");
        }
    }
    function handleRefundButtonClick() { // 'this' will be the button
        const purchaseId = parseInt(this.dataset.purchaseId);
        const novelTitle = this.dataset.novelTitle;
        const daysRemaining = parseFloat(this.dataset.daysRemaining);
        const coinsSpent = parseInt(this.dataset.coinsSpent);
        // PurchaseDate and ExpiryDate might be needed for a more precise original duration calculation
        // const purchaseDate = new Date(this.dataset.purchaseDate); 
        // const expiryDate = new Date(this.dataset.expiryDate);

        console.log("Refund button clicked for purchaseId:", purchaseId, "daysRemaining:", daysRemaining, "coinsSpent:", coinsSpent);


        const modal = document.getElementById('refundModal');
        if (!modal) { console.error("Refund modal not found"); return; }

        const modalTitle = modal.querySelector('.modal-title');
        const modalNovelTitleEl = modal.querySelector('#refundModalNovelTitle'); // Target specific P tag
        const refundForm = modal.querySelector('#refundApiForm');
        const hiddenInput = refundForm?.querySelector('input[name="purchaseId"]');
        const estimatedRefundEl = modal.querySelector('#modalRefundAmount');
        const eligibilityEl = modal.querySelector('#refundModalEligibility');
        const errorDiv = modal.querySelector('#refundError'); // For displaying errors in modal
        const confirmButton = modal.querySelector('#confirmRefundApiButton');

        if (errorDiv) { errorDiv.textContent = ''; errorDiv.classList.add('d-none'); }

        if (modalTitle) modalTitle.textContent = `Confirm Refund for ${novelTitle}`;
        if (modalNovelTitleEl) modalNovelTitleEl.innerHTML = `Are you sure you want to refund your purchase of <strong>${novelTitle}</strong>?`;
        if (hiddenInput) hiddenInput.value = purchaseId;

        confirmButton.disabled = true; // Disable by default
        estimatedRefundEl.parentElement.classList.add('d-none'); // Hide estimation div by default
        if (eligibilityEl) eligibilityEl.textContent = ''; // Clear previous eligibility

        if (daysRemaining <= 1) {
            if (eligibilityEl) {
                eligibilityEl.textContent = "This purchase is not eligible for refund (1 day or less remaining).";
                eligibilityEl.className = 'small text-danger'; // Make it stand out
            }
            if (estimatedRefundEl) estimatedRefundEl.textContent = '0';
        } else {
            // Assume coinsSpent represents the coins for the original duration.
            // If 1 coin = 1 day, then coinsSpent is the original number of days.
            const originalTotalDays = coinsSpent;

            if (originalTotalDays <= 0 || daysRemaining > originalTotalDays) { // Sanity check
                if (eligibilityEl) {
                    eligibilityEl.textContent = "Cannot calculate refund due to invalid purchase data.";
                    eligibilityEl.className = 'small text-danger';
                }
                if (estimatedRefundEl) estimatedRefundEl.textContent = '0';
            } else {
                // Pro-rate: (daysRemaining / originalTotalDays) is the fraction of time left.
                // Refund 50% of the value of the remaining time.
                const valueOfRemainingTime = coinsSpent * (daysRemaining / originalTotalDays);
                let calculatedRefund = valueOfRemainingTime * 0.5; // 50% of remaining value

                // Rounding rule: 1.4 becomes 1, 1.5 becomes 2 (round half up, effectively)
                let finalRefundAmount = Math.round(calculatedRefund);

                // As per your rule: "if its 1.5 then it will be 2" (Math.round does this)
                // "if 1.4 it will be 1" (Math.round does this if it rounds to nearest, Math.floor for 1)
                // Let's use Math.round for "round half to even" or standard rounding.
                // If you specifically want "1.4 -> 1" and "1.5 -> 2", it's Math.round().
                // If you wanted "1.4 -> 1" and "1.9 -> 1" (floor), use Math.floor().
                // If you wanted "1.1 -> 2" and "1.9 -> 2" (ceil), use Math.ceil().
                // Your rule "1.4 is 1, 1.5 is 2" implies Math.round().

                if (finalRefundAmount < 1 && calculatedRefund > 0.001) { // If any refund was due, give at least 1
                    finalRefundAmount = 1;
                } else if (calculatedRefund <= 0) {
                    finalRefundAmount = 0;
                }

                if (finalRefundAmount >= 1) {
                    if (estimatedRefundEl) estimatedRefundEl.textContent = finalRefundAmount;
                    estimatedRefundEl.parentElement.classList.remove('d-none');
                    if (eligibilityEl) {
                        eligibilityEl.textContent = "You will receive a 50% refund based on the pro-rated remaining time, rounded.";
                        eligibilityEl.className = 'small text-muted';
                    }
                    confirmButton.disabled = false;
                } else {
                    if (eligibilityEl) {
                        eligibilityEl.textContent = "Calculated refund amount is less than 1 Coin after proration and fee.";
                        eligibilityEl.className = 'small text-danger';
                    }
                    if (estimatedRefundEl) estimatedRefundEl.textContent = '0';
                }
            }
        }
        // If modal is shown via data-bs-toggle, new bootstrap.Modal(modal).show() is not strictly needed
        // but can be used if you want to control it entirely from JS.
    }

    async function handleRefundFormSubmit(e) { // 'this' will be the form
        e.preventDefault();
        const purchaseId = parseInt(this.elements['purchaseId'].value);
        const submitButton = this.querySelector('#confirmRefundApiButton');
        const originalButtonText = submitButton.textContent; // Store text, not full HTML
        const errorDiv = document.getElementById('refundModal').querySelector('#refundError');

        if (errorDiv) { errorDiv.textContent = ''; errorDiv.classList.add('d-none'); }

        submitButton.disabled = true;
        submitButton.innerHTML = `<span class="spinner-border spinner-border-sm"></span> Processing...`;

        try {
            const apiResponse = await fetchData(`${API_BASE_URL}/RefundPurchase`, {
                method: 'POST',
                body: JSON.stringify({ purchaseId }) // API expects RefundPurchaseRequest
            });
            // apiResponse is the full {success, message, data} object
            showToast(apiResponse.message, 'success');

            const refundModalEl = document.getElementById('refundModal');
            const refundModalInstance = bootstrap.Modal.getInstance(refundModalEl);
            if (refundModalInstance) {
                refundModalInstance.hide();
            }

            loadMyLibraryPage(1, currentLibrarySortOrder, currentLibrarySearchTerm); // Refresh library to page 1 with current filters
        } catch (error) {
            if (errorDiv) {
                errorDiv.textContent = error.message || "Refund failed. Please try again.";
                errorDiv.classList.remove('d-none');
            } else {
                showToast(error.message || "Refund failed.", "error"); // Fallback toast
            }
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = originalButtonText; // Restore just text
        }
    }
    // Add near other page-specific variables if needed, or keep within function scope
    let currentHistorySearchTerm = '';
    let currentHistorySearchType = 'description';

    // New setup function for Coin History page
    function setupCoinHistoryPage() {
        const searchForm = document.getElementById('coinHistorySearchForm');
        const searchStringInput = document.getElementById('historySearchString');
        const searchTypeSelect = document.getElementById('historySearchType');
        const searchTypeHelp = document.getElementById('historySearchTypeHelp');
        const resetButton = document.getElementById('resetHistorySearchButton');


        if (searchTypeSelect && searchTypeHelp) {
            searchTypeSelect.addEventListener('change', function () {
                searchTypeHelp.style.display = this.value === 'type' ? 'block' : 'none';
            });
        }

        if (searchForm) {
            searchForm.addEventListener('submit', (e) => {
                e.preventDefault();
                currentHistorySearchTerm = searchStringInput.value.trim();
                currentHistorySearchType = searchTypeSelect.value;
                loadCoinHistoryPage(1, currentHistorySearchTerm, currentHistorySearchType);
            });
        }
        if (resetButton && searchStringInput && searchTypeSelect) {
            resetButton.addEventListener('click', () => {
                searchStringInput.value = '';
                searchTypeSelect.value = 'description';
                currentHistorySearchTerm = '';
                currentHistorySearchType = 'description';
                if (searchTypeHelp) searchTypeHelp.style.display = 'none';
                loadCoinHistoryPage(1, '', '');
            });
        }

        // Initial load
        loadCoinHistoryPage(1, currentHistorySearchTerm, currentHistorySearchType);
    }

    // --- Coin History Page ---
    async function loadCoinHistoryPage(page = 1, searchTerm = currentHistorySearchTerm, searchType = currentHistorySearchType) {
        console.log(`loadCoinHistoryPage: Called for page ${page}, searchTerm: '${searchTerm}', searchType: '${searchType}'`);
        // Update global search terms for pagination to use
        currentHistorySearchTerm = searchTerm;
        currentHistorySearchType = searchType;
        try {
            const apiUrl = `${API_BASE_URL}/GetCoinHistory?page=${page}&searchString=${encodeURIComponent(searchTerm)}&searchType=${encodeURIComponent(searchType)}`;
            const apiResponse = await fetchData(apiUrl);

            if (!apiResponse || !apiResponse.success || !apiResponse.data) {
                console.error("loadCoinHistoryPage: Invalid or unsuccessful API response", apiResponse);
                throw new Error("Failed to retrieve coin history data from API.");
            }

            console.log("loadCoinHistoryPage: API data received:", apiResponse.data);
            populateCoinHistoryView(apiResponse.data); // This remains the same
            renderPagination('coinHistoryPagination', apiResponse.data, loadCoinHistoryPage, searchTerm, searchType); // Pass current search terms for pagination
        } catch (error) {
            console.error("Error in loadCoinHistoryPage:", error);
            const historyContainer = document.getElementById('coinHistoryTableBody');
            if (historyContainer) historyContainer.innerHTML = '<tr><td colspan="4" class="text-danger text-center">Failed to load transaction history. Please try again.</td></tr>';
            else console.error("coinHistoryTableBody not found to display error for page load");

            // Clear pagination too on error
            const paginationContainer = document.getElementById('coinHistoryPagination');
            const pageInfoContainer = document.getElementById('coinHistoryPageInfo');
            if (paginationContainer) paginationContainer.innerHTML = '';
            if (pageInfoContainer) pageInfoContainer.innerHTML = '';
        }
    }

    function populateCoinHistoryView(pagedTransactions) {
        console.log("populateCoinHistoryView: Data received:", pagedTransactions);
        const tbody = document.getElementById('coinHistoryTableBody');
        if (!tbody) { console.error("Coin history table body #coinHistoryTableBody NOT FOUND."); return; }

        tbody.innerHTML = ''; // Clear previous content, including any spinners if they were inside

        if (pagedTransactions && pagedTransactions.items && pagedTransactions.items.length > 0) {
            console.log(`populateCoinHistoryView: Rendering ${pagedTransactions.items.length} transactions.`);
            let rowsHtml = '';
            pagedTransactions.items.forEach(t => {
                let typeBadge = '';
                switch (t.type) {
                    case 0: typeBadge = `<span class="badge bg-success">Purchase</span>`; break;
                    case 1: typeBadge = `<span class="badge bg-warning text-dark">Spend</span>`; break;
                    case 2: typeBadge = `<span class="badge bg-info">Refund</span>`; break;
                    case 3: typeBadge = `<span class="badge bg-primary">Bonus</span>`; break;
                    case 4: typeBadge = `<span class="badge bg-danger">Expired</span>`; break;
                    default: typeBadge = `<span class="badge bg-secondary">Other (${t.type})</span>`; break;
                }
                const amountClass = (t.type === 0 || t.type === 2 || t.type === 3) ? 'text-success' : 'text-danger';
                const amountPrefix = (t.type === 0 || t.type === 2 || t.type === 3) ? '+' : '-';
                rowsHtml += `
                <tr>
                    <td>${formatDate(t.createdAt)}</td>
                    <td>${typeBadge}</td>
                    <td><span class="${amountClass}">${amountPrefix}${t.amount}</span></td>
                    <td>
                        ${escapeHtml(t.description) || ''}
                        ${t.novelId && t.novelTitle ? `<a href="/Novel/Index/${t.novelId}" class="ms-1" title="View Novel: ${escapeHtml(t.novelTitle)}"><i class="bi bi-box-arrow-up-right"></i></a>` : ''}
                    </td>
                </tr>`;
            });
            tbody.innerHTML = rowsHtml;
            console.log("populateCoinHistoryView: Rows rendered.");
        } else {
            console.log("populateCoinHistoryView: No transaction items to render.");
            tbody.innerHTML = '<tr><td colspan="4" class="text-center p-3">No transactions found.</td></tr>';
        }
    }

    // --- Gift Coins Page ---
    function setupGiftCoinsPage() {
        const form = document.getElementById('giftCoinsApiForm'); // Use the new ID
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const recipientEmail = form.elements['recipientEmail'].value.trim(); // Changed from recipientUsername
                const amount = parseInt(form.elements['amount'].value);
                const button = form.querySelector('#sendGiftButton');

                if (!recipientEmail) {
                    showToast("Please enter the recipient's email.", "warning");
                    return;
                }
                if (isNaN(amount) || amount <= 0) {
                    showToast("Please enter a valid amount to gift.", "warning");
                    return;
                }

                button.disabled = true;
                button.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Sending...`;

                try {
                    const apiResponse = await fetchData(`${API_BASE_URL}/GiftCoins`, {
                        method: 'POST',
                        body: JSON.stringify({ recipientEmail, amount }) // Send recipientEmail
                    });
                    showToast(apiResponse.message, 'success'); // Use the message from the full response
                    form.reset();
                    // You might want to update the sender's coin balance on the UI if they are on the wallet index page
                    // or redirect them. For now, just a success message.
                    // If on Wallet/Index, could call loadWalletSummary() or loadWalletIndexPage()
                } catch (error) {
                    // Error already shown by fetchData, but you might want specific UI updates here
                    // Example: Update a dedicated message div on this page.
                    const messagesDiv = document.getElementById('giftCoinsMessages');
                    if (messagesDiv) {
                        messagesDiv.innerHTML = `<div class="alert alert-danger">${error.message || "Failed to send gift."}</div>`;
                    }
                } finally {
                    button.disabled = false;
                    button.innerHTML = `<i class="bi bi-gift"></i> Send Gift`;
                }
            });
        }
    }

    // --- Bank Transfer Instructions Page ---
    function loadBankTransferInstructionsPage() {
        const urlParams = new URLSearchParams(window.location.search);
        const transactionRef = urlParams.get('ref');
        // Get coinsAmount and totalPrice from URL, parse them as numbers
        const coinsAmountFromUrl = parseInt(urlParams.get('amount'));
        const totalPriceFromUrl = parseInt(urlParams.get('totalPrice'));

        const pendingPaymentJson = sessionStorage.getItem(`pendingPayment_${transactionRef}`);
        const loadingEl = document.getElementById('bankTransferContentLoading');
        const contentEl = document.getElementById('bankTransferContent');

        if (!pendingPaymentJson) {
            console.error("Pending payment details not found in session storage for bank transfer. Ref:", transactionRef);
            if (loadingEl && loadingEl.parentElement) {
                loadingEl.parentElement.innerHTML = "<p class='text-danger text-center p-4'>Error: Could not load payment details. Your session may have expired or the link is incorrect. Please try initiating the purchase again.</p>";
            } else if (contentEl) { // Fallback if loadingEl's parent isn't there
                contentEl.innerHTML = "<p class='text-danger text-center p-4'>Error: Could not load payment details...</p>";
                contentEl.style.display = 'block';
                if (loadingEl) loadingEl.style.display = 'none';
            }
            return;
        }

        const pendingPayment = JSON.parse(pendingPaymentJson);
        const bankDetails = pendingPayment?.bankDetails;

        if (contentEl && bankDetails) {
            // Use coinsAmountFromUrl if available, otherwise from pendingPayment
            const displayCoins = !isNaN(coinsAmountFromUrl) ? coinsAmountFromUrl : pendingPayment.coinsAmount;
            // Use totalPriceFromUrl if available, otherwise from pendingPayment
            const displayTotal = !isNaN(totalPriceFromUrl) ? totalPriceFromUrl : pendingPayment.totalPrice;
            // Use transactionRef from URL if available (usually more reliable as it came with the link), otherwise from pendingPayment
            const displayRef = transactionRef || pendingPayment.transactionId;

            const bankSummaryCoinsEl = document.getElementById('bankSummaryCoins');
            if (bankSummaryCoinsEl) bankSummaryCoinsEl.textContent = displayCoins;
            else console.error("Element with ID 'bankSummaryCoins' not found.");

            const bankSummaryTotalPriceEl = document.getElementById('bankSummaryTotalPrice');
            if (bankSummaryTotalPriceEl) bankSummaryTotalPriceEl.textContent = `${displayTotal.toLocaleString()} VND`;
            else console.error("Element with ID 'bankSummaryTotalPrice' not found.");

            const bankSummaryRefCodeEl = document.getElementById('bankSummaryRefCode');
            if (bankSummaryRefCodeEl) bankSummaryRefCodeEl.textContent = displayRef;
            else console.error("Element with ID 'bankSummaryRefCode' not found.");


            const detailsSection = document.getElementById('bankDetailsSection');
            if (detailsSection) {
                detailsSection.innerHTML = `
                <div class="row mb-2"><div class="col-md-4 text-muted">Bank Name:</div><div class="col-md-8 text-white"><strong>${escapeHtml(bankDetails.bankName)}</strong></div></div>
                <div class="row mb-2"><div class="col-md-4 text-muted">Account Name:</div><div class="col-md-8 text-white"><strong>${escapeHtml(bankDetails.accountName)}</strong></div></div>
                <div class="row mb-2"><div class="col-md-4 text-muted">Account No:</div><div class="col-md-8"><div class="bg-dark text-light p-2 rounded d-flex justify-content-between align-items-center"><strong>${escapeHtml(bankDetails.accountNumber)}</strong><button type="button" class="btn btn-sm btn-outline-light copy-btn" data-copy-text="${escapeHtml(bankDetails.accountNumber)}"><i class="bi bi-clipboard"></i></button></div></div></div>
                <div class="row mb-2"><div class="col-md-4 text-muted">Branch:</div><div class="col-md-8 text-white"><strong>${escapeHtml(bankDetails.branch)}</strong></div></div>
                <div class="row"><div class="col-md-4 text-muted">Transfer Note:</div><div class="col-md-8"><div class="bg-dark text-warning p-2 rounded d-flex justify-content-between align-items-center"><strong>NOVEL-${escapeHtml(displayRef)}</strong><button type="button" class="btn btn-sm btn-outline-warning copy-btn" data-copy-text="NOVEL-${escapeHtml(displayRef)}"><i class="bi bi-clipboard"></i></button></div></div></div>
            `;
            } else {
                console.error("Element with ID 'bankDetailsSection' not found.");
            }

            const nextStepsOl = document.getElementById('bankNextSteps');
            if (nextStepsOl) {
                nextStepsOl.innerHTML = `
                <li class="mb-2 text-white">Make a bank transfer of <strong>${displayTotal.toLocaleString()} VND</strong> to the account details above.</li>
                <li class="mb-2 text-white">Include <strong>NOVEL-${escapeHtml(displayRef)}</strong> in your transfer description.</li>
                <li class="mb-2 text-white">After completing the transfer, click "Verify My Transfer" below.</li>
                <li class="text-white">Your NovelCoins will be added once verified (this is simulated).</li>
            `;
            } else {
                console.error("Element with ID 'bankNextSteps' not found.");
            }

            const verifyLink = document.getElementById('verifyBankTransferLink');
            if (verifyLink) {
                verifyLink.href = `/Wallet/VerifyBankTransfer?reference=${encodeURIComponent(displayRef)}`;
                verifyLink.classList.remove('disabled');
            } else {
                console.error("Element with ID 'verifyBankTransferLink' not found.");
            }


            if (loadingEl) loadingEl.style.display = 'none';
            contentEl.style.display = 'block'; // Show the content now

            setupCopyToClipboardButtons(); // Re-attach listeners to new buttons
        } else {
            if (loadingEl && loadingEl.parentElement) {
                loadingEl.parentElement.innerHTML = "<p class='text-danger text-center p-4'>Failed to load bank transfer details. Bank details missing in payment session.</p>";
            } else if (contentEl) {
                contentEl.innerHTML = "<p class='text-danger text-center p-4'>Failed to load bank transfer details. Bank details missing in payment session.</p>";
                contentEl.style.display = 'block';
                if (loadingEl) loadingEl.style.display = 'none';
            }
            console.error("Bank transfer content element or bank details missing from pending payment.");
        }
    }

    function setupCopyToClipboardButtons() {
        // Query for buttons specifically within the bankTransferContent or globally if unique
        const parentElement = document.getElementById('bankDetailsSection') || document;
        parentElement.querySelectorAll('button.copy-btn').forEach(button => { // Added a class 'copy-btn'
            // Remove existing listener to avoid duplicates if this function is called multiple times
            const newButton = button.cloneNode(true);
            button.parentNode.replaceChild(newButton, button);

            newButton.addEventListener('click', function (e) {
                e.preventDefault();
                const textToCopy = this.dataset.copyText; // Use data attribute
                copyToClipboard(textToCopy);
            });
        });
    }
    function copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            showToast("Copied to clipboard!", "success");
        }).catch(err => {
            console.error('Could not copy text: ', err);
            showToast("Failed to copy.", "error");
        });
    }

    // --- Confirm Credit Card Payment Page (Stripe) ---
    function loadConfirmCreditCardPage() {
        const urlParams = new URLSearchParams(window.location.search);
        const transactionRef = urlParams.get('ref');
        const coinsToPurchase = urlParams.get('amount'); // This is coinsAmount
        const totalPrice = urlParams.get('totalPrice');

        // Retrieve the full pending payment details (which includes clientSecret)
        const pendingPaymentJson = sessionStorage.getItem(`pendingPayment_${transactionRef}`);
        if (!pendingPaymentJson) {
            console.error("Pending payment details not found for Stripe. Ref:", transactionRef);
            showToast("Payment session error. Please try initiating the purchase again.", "error");
            // Disable form or redirect
            const submitBtn = document.getElementById('submit-payment');
            if (submitBtn) submitBtn.disabled = true;
            return;
        }
        currentPendingPaymentDetails = JSON.parse(pendingPaymentJson); // Store globally for this page
        currentStripeClientSecret = currentPendingPaymentDetails.clientSecret; // From ApiPendingPayment (if API sets it there) or directly from InitiateCoinPurchaseResponse

        // Update UI elements with summary
        document.getElementById('summaryAmount').textContent = coinsToPurchase || currentPendingPaymentDetails.coinsAmount;
        document.getElementById('summaryTotalPrice').textContent = `${(totalPrice || currentPendingPaymentDetails.totalPrice).toLocaleString()} VND`;
        const paymentButtonAmount = document.getElementById('paymentButtonAmount');
        if (paymentButtonAmount) paymentButtonAmount.textContent = (totalPrice || currentPendingPaymentDetails.totalPrice).toLocaleString();
        // Calc and display price per coin if needed
        const pricePerCoinEl = document.getElementById('summaryPricePerCoin');
        if (pricePerCoinEl && coinsToPurchase > 0) {
            pricePerCoinEl.textContent = `${((totalPrice || currentPendingPaymentDetails.totalPrice) / coinsToPurchase).toLocaleString()} VND`;
        }


        const stripePublicKey = 'pk_test_51LRoVeHZXqHnYVCbl9bXcKRkXgGNXvJ6jFxlzp6BKDxsZKh1ZvcJy98t4W8sCjrAXDhgKyQxLB9FLbRstKjdO2MZ00T8nArYrv'; // Hardcoded for now, move to config/data-attribute

        if (!currentStripeClientSecret) {
            console.error("Stripe client secret not found for payment confirmation.");
            showToast("Payment setup error. Client secret missing.", "error");
            return;
        }
        if (!stripe) stripe = Stripe(stripePublicKey);

        const elements = stripe.elements();
        const style = { base: { color: '#ffffff', fontFamily: '"Segoe UI", "Helvetica Neue", Arial, sans-serif', fontSmoothing: 'antialiased', fontSize: '16px', '::placeholder': { color: '#aab7c4' } }, invalid: { color: '#fa755a', iconColor: '#fa755a' } };

        const cardElementContainer = document.getElementById('card-element');
        if (cardElementContainer.querySelector('.__PrivateStripeElement')) { // Check if already mounted
            console.log("Stripe card element already mounted.");
        } else if (!cardElement) {
            cardElement = elements.create('card', { style: style });
            cardElement.mount('#card-element');
        } else { // If cardElement exists but not mounted
            cardElement.mount('#card-element');
        }


        const submitButton = document.getElementById('submit-payment');
        const cardErrors = document.getElementById('card-errors');
        if (submitButton) {
            submitButton.disabled = false; // Enable on load
            submitButton.addEventListener('click', async (event) => {
                event.preventDefault();
                submitButton.disabled = true;
                submitButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Processing...';
                if (cardErrors) cardErrors.textContent = '';

                const { error, paymentIntent } = await stripe.confirmCardPayment(currentStripeClientSecret, {
                    payment_method: { card: cardElement }
                });

                if (error) {
                    if (cardErrors) cardErrors.textContent = error.message;
                    showToast(error.message || "Card payment failed.", "error");
                    submitButton.disabled = false;
                    submitButton.innerHTML = `<i class="bi bi-lock-fill me-2"></i>Pay ${(totalPrice || currentPendingPaymentDetails.totalPrice).toLocaleString()} VND`;
                } else if (paymentIntent.status === 'succeeded') {
                    showToast("Payment successful! Updating your wallet...", "success");
                    try {
                        // Use currentPendingPaymentDetails that was stored
                        await fetchData(`${API_BASE_URL}/ConfirmClientPayment`, {
                            method: 'POST',
                            body: JSON.stringify(currentPendingPaymentDetails)
                        });
                        sessionStorage.removeItem(`pendingPayment_${transactionRef}`); // Clean up
                        window.location.href = '/Wallet/Index?paymentSuccess=true';
                    } catch (apiError) {
                        showToast("Payment succeeded with Stripe, but failed to update wallet. Please contact support with Transaction ID: " + currentPendingPaymentDetails.transactionId, "error");
                        submitButton.disabled = false;
                        submitButton.innerHTML = `<i class="bi bi-lock-fill me-2"></i>Pay ${(totalPrice || currentPendingPaymentDetails.totalPrice).toLocaleString()} VND`;
                    }
                } else {
                    if (cardErrors) cardErrors.textContent = "Payment not successful: " + paymentIntent.status;
                    showToast("Payment not successful: " + paymentIntent.status, "warning");
                    submitButton.disabled = false;
                    submitButton.innerHTML = `<i class="bi bi-lock-fill me-2"></i>Pay ${(totalPrice || currentPendingPaymentDetails.totalPrice).toLocaleString()} VND`;
                }
            });
        }
    }
    // --- Verify Bank Transfer Page ---
    function loadVerifyBankTransferPage() {
        const urlParams = new URLSearchParams(window.location.search); // Get ref from URL too
        const referenceCodeFromUrl = urlParams.get('reference');

        const referenceCodeInput = document.getElementById('ReferenceCode');
        const form = document.getElementById('verifyBankTransferForm');
        const messagesDiv = document.getElementById('verifyBankTransferMessages'); // For displaying messages

        // Determine the reference code to use
        const referenceCode = referenceCodeFromUrl || window.viewData?.referenceCode;

        if (referenceCodeInput && referenceCode) {
            referenceCodeInput.value = referenceCode;
        } else {
            console.error("Reference code is missing for VerifyBankTransfer page.");
            if (messagesDiv) messagesDiv.innerHTML = "<div class='alert alert-danger'>Cannot verify transfer: Reference code missing.</div>";
            if (form) form.querySelector('button[type="submit"]').disabled = true;
            return;
        }

        if (form) {
            form.action = '#'; // Prevent default MVC POST, JS will handle it.
            form.addEventListener('submit', async (e) => {
                e.preventDefault();

                const submitButton = form.querySelector('button[type="submit"]');
                const originalButtonHTML = submitButton.innerHTML; // Store original content

                submitButton.disabled = true;
                submitButton.innerHTML = `<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Submitting...`;
                if (messagesDiv) messagesDiv.innerHTML = ''; // Clear previous messages

                // Retrieve the ApiPendingPayment object from sessionStorage using the referenceCode
                const pendingPaymentJson = sessionStorage.getItem(`pendingPayment_${referenceCode}`);

                if (!pendingPaymentJson) {
                    showToast("Verification failed: Payment session data missing. Please try initiating the purchase again.", "error");
                    if (messagesDiv) messagesDiv.innerHTML = `<div class="alert alert-danger">Payment session data not found. Please restart the purchase process.</div>`;
                    submitButton.disabled = false;
                    submitButton.innerHTML = originalButtonHTML;
                    return;
                }

                try {
                    const pendingPaymentDetails = JSON.parse(pendingPaymentJson);

                    // Basic check to ensure it's for a bank transfer (PaymentMethod enum value for BankTransfer is 1)
                    if (pendingPaymentDetails.paymentMethod !== 1) {
                        showToast("Verification error: This reference is not for a bank transfer.", "error");
                        if (messagesDiv) messagesDiv.innerHTML = `<div class="alert alert-danger">This reference code is not for a bank transfer.</div>`;
                        submitButton.disabled = false;
                        submitButton.innerHTML = originalButtonHTML;
                        return;
                    }

                    // Call the ConfirmClientPayment API endpoint
                    const apiResponse = await fetchData(`${API_BASE_URL}/ConfirmClientPayment`, {
                        method: 'POST',
                        body: JSON.stringify(pendingPaymentDetails) // Send the full stored pending payment details
                    });

                    if (apiResponse.success) {
                        showToast(apiResponse.message || "Bank transfer 'verified' and coins credited (simulated).", "success");
                        sessionStorage.removeItem(`pendingPayment_${referenceCode}`); // Clean up session storage

                        // Redirect to wallet index after a short delay
                        if (messagesDiv) messagesDiv.innerHTML = `<div class="alert alert-success">${apiResponse.message || "Success!"} Redirecting...</div>`;
                        setTimeout(() => {
                            window.location.href = '/Wallet/Index?bankTransferVerified=true';
                        }, 2000);
                    } else {
                        // fetchData should have shown a toast. Display message on page too.
                        if (messagesDiv) messagesDiv.innerHTML = `<div class="alert alert-danger">${apiResponse.message || "Verification submission failed."}</div>`;
                        submitButton.disabled = false;
                        submitButton.innerHTML = originalButtonHTML;
                    }
                } catch (error) {
                    // fetchData should have shown a toast. Display message on page too.
                    console.error("Error submitting bank transfer verification:", error);
                    if (messagesDiv) messagesDiv.innerHTML = `<div class="alert alert-danger">${error.message || "An error occurred during verification."}</div>`;
                    submitButton.disabled = false;
                    submitButton.innerHTML = originalButtonHTML;
                }
            });
        } else {
            console.error("VerifyBankTransferForm not found.");
        }
    }

    function init() {
        console.log("WalletViewManager: init() called.");
        getCsrfToken();
        if (!document.getElementById('toast-container')) createToastContainer();

        const pathname = window.location.pathname.toLowerCase();
        console.log("WalletViewManager: Current pathname for init:", pathname);

        // Handle both "/wallet" and "/wallet/index" as the index page
        if (pathname === '/wallet' || pathname.startsWith('/wallet/index')) {
            console.log("WalletViewManager: Path matches /wallet or /wallet/index, calling loadWalletIndexPage().");
            loadWalletIndexPage();
        } else if (pathname.startsWith('/wallet/purchasecoins')) {
            console.log("WalletViewManager: Path matches /wallet/purchasecoins, calling loadPurchaseCoinsPage().");
            loadPurchaseCoinsPage();
        } else if (pathname.startsWith('/wallet/mylibrary')) {
            console.log("WalletViewManager: Path matches /wallet/mylibrary, calling setupMyLibraryPage()."); // CORRECTED CALL
            setupMyLibraryPage();
        } else if (pathname.startsWith('/wallet/coinhistory')) {
        console.log("WalletViewManager: Path matches /wallet/coinhistory, calling setupCoinHistoryPage().");
        setupCoinHistoryPage(); // Changed from loadCoinHistoryPage to a setup function
        } else if (pathname.startsWith('/wallet/giftcoins')) {
            console.log("WalletViewManager: Path matches /wallet/giftcoins, calling setupGiftCoinsPage().");
            setupGiftCoinsPage();
        } else if (pathname.startsWith('/wallet/banktransferinstructions')) {
            console.log("WalletViewManager: Path matches /wallet/banktransferinstructions, calling loadBankTransferInstructionsPage().");
            loadBankTransferInstructionsPage();
        } else if (pathname.startsWith('/wallet/confirmcreditcardpayment')) {
            console.log("WalletViewManager: Path matches /wallet/confirmcreditcardpayment, calling loadConfirmCreditCardPage().");
            loadConfirmCreditCardPage();
        } else if (pathname.startsWith('/wallet/verifybanktransfer')) {
            console.log("WalletViewManager: Path matches /wallet/verifybanktransfer, calling loadVerifyBankTransferPage().");
            loadVerifyBankTransferPage();
        }
        else {
            console.log("WalletViewManager: Path does not match any known wallet page for init:", pathname);
        }
        // Auto-dismiss TempData alerts
        setTimeout(() => {
            document.querySelectorAll('.alert-dismissible.show').forEach(alert => {
                // Using Bootstrap's JS API if available
                const bsAlert = bootstrap?.Alert?.getInstance(alert);
                if (bsAlert) {
                    bsAlert.close();
                } else { // Fallback if Bootstrap JS not fully initialized or alert is custom
                    alert.style.opacity = '0';
                    setTimeout(() => alert.style.display = 'none', 350);
                }
            });
        }, 7000); // Dismiss after 7 seconds
    }

    return {
        init,
        copyToClipboard, // Ensure copyToClipboard is defined within this IIFE if exposed
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    console.log("WalletViewManager: DOMContentLoaded fired.");
    if (window.authInfo) {
        console.log("WalletViewManager: authInfo found, calling init.", window.authInfo);
        WalletViewManager.init();
    } else {
        console.warn('WalletViewManager: window.authInfo not set for Wallet pages. WalletViewManager may not initialize fully.');
    }
});