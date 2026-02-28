const NovelViewManager = (function () {
    const API_BASE_URL = '/api/NovelApi';
    let csrfToken = null; // Will be set on init

    // --- UTILITY FUNCTIONS ---
    function getCsrfToken() {
        if (!csrfToken) {
            const tokenInput = document.querySelector('input[name="__RequestVerificationToken"]');
            if (tokenInput) {
                csrfToken = tokenInput.value;
            } else {
                console.warn('CSRF token input field not found. POST/PUT requests might fail.');
            }
        }
        return csrfToken;
    }

    function isAuthenticated() { return window.authInfo && window.authInfo.isAuthenticated; }
    function isAdmin() { return window.authInfo && window.authInfo.isAdmin; }

    function formatDate(dateString, options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString(undefined, options);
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
                setTimeout(() => toast.remove(), 300);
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
        // IMPORTANT: Ensure options.headers is an object BEFORE trying to add properties to it
        options.headers = incomingOptions.headers ? { ...incomingOptions.headers } : {};

        if (options.method && options.method.toUpperCase() !== 'GET' && options.method.toUpperCase() !== 'HEAD') {
            options.headers['Content-Type'] = 'application/json';
            options.headers['RequestVerificationToken'] = getCsrfToken();
        }

        console.log(`fetchData: Final options for fetch to ${url}:`, JSON.stringify(options)); // Log options before fetch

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
                throw new Error("Invalid response format from server.");
            }

            if (responseData && typeof responseData.success === 'boolean' && !responseData.success) {
                errorMessage = responseData.message || `API operation failed for ${url}.`;
                console.error('API Error (success:false):', responseData);
                showToast(errorMessage, 'error');
                throw new Error(errorMessage);
            }
            return responseData; // Returns { success, data, message }

        } catch (error) {
            console.error(`Outer Catch in fetchData for ${url}:`, error);
            if (error.message &&
                !error.message.includes('HTTP error!') &&
                !error.message.includes('Request failed:') &&
                !error.message.includes('API operation failed') &&
                !error.message.includes('Invalid response format')) {
                showToast(error.message || 'A network or processing error occurred.', 'error');
            }
            throw error;
        }
    }

    function renderPagination(containerId, pagedData, loadFunction, ...args) {
        const container = document.getElementById(containerId);
        const pageInfoContainer = document.getElementById(containerId.replace('Pagination', 'PageInfo'));

        if (!container) { console.warn("Pagination container not found:", containerId); return; }
        container.innerHTML = '';
        if (pageInfoContainer) pageInfoContainer.innerHTML = '';

        if (!pagedData || pagedData.totalPages <= 1) return;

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

        if (pageInfoContainer) {
            pageInfoContainer.textContent = `Page ${pageNumber} of ${totalPages}`;
        }
    }

    // --- Novel Index Page (Novel/Index) ---
    async function loadNovelIndexPage(novelId) {
        try {
            const apiResponse = await fetchData(`${API_BASE_URL}/GetNovelDetail/${novelId}?commentPage=1`); // apiResponse is {success, data, message}
            console.log("API Response for Index Page:", apiResponse); // Log the whole object

            if (!apiResponse || !apiResponse.success || !apiResponse.data || !apiResponse.data.novel) { // Check structure
                console.error("loadNovelIndexPage: Invalid or unsuccessful API response, or data.novel missing.", apiResponse);
                throw new Error("Invalid data received from server for novel index.");
            }

            const novelDetailData = apiResponse.data; // This is NovelDetailPayload
            console.log("loadNovelIndexPage: Extracted novelDetailData:", novelDetailData);

            populateNovelIndexView(novelDetailData);
            setupNovelIndexEventListeners(novelId, novelDetailData); // Pass novelDetailData

        } catch (error) {
            console.error("Error in loadNovelIndexPage's try block:", error);
            const container = document.querySelector('.container.my-4'); // Be more specific if possible
            if (container) container.innerHTML = `<p class="text-danger text-center">${error.message || 'Failed to load novel details. Please try again later.'}</p>`;
        }
    }


    async function loadNovelIndexComments(page, novelId) {
        try {
            const apiResponse = await fetchData(`${API_BASE_URL}/GetNovelDetail/${novelId}?commentPage=${page}`);
            if (apiResponse && apiResponse.success && apiResponse.data && apiResponse.data.comments) {
                renderNovelCommentsList(apiResponse.data.comments);
                renderPagination('novelCommentsPagination', apiResponse.data.comments, loadNovelIndexComments, novelId);
            } else {
                console.error("Failed to fetch comments or comments data missing for index page.", apiResponse);
                showToast("Could not load comments for this page.", "error");
            }
        } catch (error) {
            showToast("Failed to load comments for this page.", "error");
        }
    }
    function populateNovelIndexView(data) {
        const novel = data.novel;
        document.title = novel.title;
        const breadcrumbActive = document.querySelector('nav .breadcrumb-item.active');
        if (breadcrumbActive) breadcrumbActive.textContent = novel.title; else console.error("Breadcrumb active element not found");


        let el;
        const adminSection = document.getElementById('novelDetailAdminSection');
        console.log("Element for novelDetailAdminSection:", adminSection);

        el = document.getElementById('novelDetailChapterListLink');
        console.log("Element for novelDetailChapterListLink:", el);
        if (el) {
            el.href = `/Novel/Chapters/${novel.id}`;
            el.classList.remove('disabled');
        } else {
            console.error("novelDetailChapterListLink not found!");
        }

        el = document.getElementById('novelDetailReviewsLink');
        console.log("Element for novelDetailReviewsLink:", el);
        if (el) {
            el.href = `/Novel/Reviews/${novel.id}`;
            el.classList.remove('disabled');
        } else {
            console.error("novelDetailReviewsLink not found!");
        }

        el = document.getElementById('novelDetailViewAllChaptersLink');
        console.log("Element for novelDetailViewAllChaptersLink:", el);
        if (el) {
            el.href = `/Novel/Chapters/${novel.id}`;
            el.classList.remove('disabled');
        } else {
            console.error("novelDetailViewAllChaptersLink not found!");
        }

        if (adminSection) {
            if (data.isAdmin) {
                adminSection.style.display = '';

                el = document.getElementById('adminEditNovelLink');
                console.log("Element for adminEditNovelLink:", el);
                if (el) el.href = `/Admin/NovelManagement/Edit/${novel.id}`; else console.error("adminEditNovelLink not found!");

                el = document.getElementById('adminManageChaptersLink');
                console.log("Element for adminManageChaptersLink:", el);
                if (el) el.href = `/Admin/Chapter/Index?novelId=${novel.id}`; else console.error("adminManageChaptersLink not found!");
            } else {
                adminSection.style.display = 'none';
            }
        }

        const coverImg = document.querySelector('.novel-cover-img');
        const coverPlaceholder = document.querySelector('.novel-cover-placeholder');
        if (novel.coverImage) {
            if (coverImg) {
                coverImg.src = novel.coverImage;
                coverImg.alt = `${novel.title} Cover`;
                coverImg.style.display = '';
            }
            if (coverPlaceholder) coverPlaceholder.style.display = 'none';
        } else {
            if (coverImg) coverImg.style.display = 'none';
            if (coverPlaceholder) coverPlaceholder.style.display = '';
        }

        const novelDetailTitleEl = document.getElementById('novelDetailTitle');
        if (novelDetailTitleEl) novelDetailTitleEl.textContent = novel.title; else console.error("novelDetailTitle not found!");

        const novelDetailAuthorEl = document.getElementById('novelDetailAuthor');
        if (novelDetailAuthorEl) novelDetailAuthorEl.textContent = `by ${novel.authorName}`; else console.error("novelDetailAuthor not found!");


        const ratingContainer = document.getElementById('novelDetailRatingStars');
        if (ratingContainer) {
            ratingContainer.innerHTML = '';
            for (let i = 1; i <= 5; i++) {
                const star = document.createElement('i');
                star.className = `bi ${i <= Math.round(data.averageRating) ? "bi-star-fill text-warning" : "bi-star"}`;
                ratingContainer.appendChild(star);
            }
        } else {
            console.error("novelDetailRatingStars not found!");
        }

        const ratingTextEl = document.getElementById('novelDetailRatingText');
        if (ratingTextEl) {
            ratingTextEl.textContent = `${data.averageRating.toFixed(1)}/5.0 (${data.reviewCount} ${data.reviewCount === 1 ? "review" : "reviews"})`;
        } else {
            console.error("novelDetailRatingText not found!");
        }

        const bookmarkButton = document.querySelector('#toggleBookmarkForm button');
        if (bookmarkButton) {
            const bookmarkIcon = bookmarkButton.querySelector('i');
            // Clear existing text nodes, but keep the icon
            Array.from(bookmarkButton.childNodes).forEach(child => {
                if (child.nodeType === Node.TEXT_NODE) {
                    bookmarkButton.removeChild(child);
                }
            });

            if (data.isBookmarked) {
                bookmarkIcon.className = 'bi bi-bookmark-check-fill';
                bookmarkButton.appendChild(document.createTextNode(' Remove Bookmark'));
            } else {
                bookmarkIcon.className = 'bi bi-bookmark';
                bookmarkButton.appendChild(document.createTextNode(' Add Bookmark'));
            }
            bookmarkButton.classList.remove('disabled');
        } else {
            console.error("Bookmark button within #toggleBookmarkForm not found!");
        }

        const latestChaptersUl = document.getElementById('novelDetailLatestChapters');
        if (latestChaptersUl) {
            latestChaptersUl.innerHTML = '';
            if (data.latestChapters && data.latestChapters.length > 0) {
                data.latestChapters.forEach(ch => {
                    latestChaptersUl.innerHTML += `
                        <li class="list-group-item bg-dark text-light border-secondary">
                            <a href="/Novel/Read/${ch.id}" class="text-decoration-none text-light">
                                <div class="d-flex justify-content-between align-items-center">
                                    <span>Chapter ${ch.chapterNumber}: ${ch.title}</span>
                                    <small class="text-muted">${formatDate(ch.releaseDate, { month: 'short', day: 'numeric' })}</small>
                                </div>
                            </a>
                        </li>`;
                });
            } else {
                latestChaptersUl.innerHTML = '<li class="list-group-item bg-dark text-muted">No chapters available</li>';
            }
        } else {
            console.error("novelDetailLatestChapters not found!");
        }

        const descriptionEl = document.getElementById('novelDetailDescription');
        if (descriptionEl) descriptionEl.textContent = novel.description; else console.error("novelDetailDescription not found!");

        const genresDiv = document.getElementById('novelDetailGenres');
        if (genresDiv) {
            genresDiv.innerHTML = '';
            if (novel.lightNovelGenres && novel.lightNovelGenres.length > 0) {
                novel.lightNovelGenres.forEach(lng => {
                    if (lng.genre) {
                        genresDiv.innerHTML += `<a href="/Home/Search?page=1&sortOrder=title_asc&searchType=Title&genres=${lng.genre.id}" class="badge bg-secondary text-decoration-none me-1 mb-1 p-2">${lng.genre.name}</a>`;
                    } else {
                        console.warn("Genre data missing for a LightNovelGenre entry:", lng);
                    }
                });
            } else {
                genresDiv.innerHTML = '<span class="text-muted">No genres specified</span>';
            }
        } else {
            console.error("novelDetailGenres not found!");
        }

        const commentCountHeaderEl = document.getElementById('novelDetailCommentCountHeader');
        if (commentCountHeaderEl) commentCountHeaderEl.textContent = `Comments (${data.comments.totalCount})`; else console.error("novelDetailCommentCountHeader not found!");

        renderNovelCommentsList(data.comments); // Initial render of first page
        renderPagination('novelCommentsPagination', data.comments, loadNovelIndexComments, novel.id);
    }

    function renderNovelCommentsList(pagedComments) {
        const commentsContainer = document.getElementById('novelDetailCommentsList'); // Use specific ID
        if (!commentsContainer) {
            console.error("novelDetailCommentsList container not found!");
            return;
        }
        commentsContainer.innerHTML = '';
        if (pagedComments.items && pagedComments.items.length > 0) {
            pagedComments.items.forEach(comment => {
                commentsContainer.innerHTML += `
                    <div class="list-group-item bg-dark text-light border-secondary">
                        <div class="d-flex w-100 justify-content-between">
                            <div class="d-flex align-items-center">
                                <img src="${comment.user.profileImage || '/images/default-avatar.png'}" class="rounded-circle me-2" alt="profile" width="30" height="30" />
                                <h6 class="mb-0">${comment.user.displayName}</h6>
                            </div>
                            <small class="text-muted">${formatDate(comment.createdAt)}</small>
                        </div>
                        <p class="mt-2 mb-0">${escapeHtml(comment.content)}</p>
                    </div>`;
            });
        } else {
            commentsContainer.innerHTML = `<div class="list-group-item bg-dark text-light text-center py-4 border-secondary">
                                              <i class="bi bi-chat-left-text display-4 text-muted"></i>
                                              <p class="mt-3 text-muted">No comments yet. Be the first to comment!</p>
                                           </div>`;
        }
        const commentCountHeader = document.getElementById('novelDetailCommentCountHeader'); // Use specific ID
        if (commentCountHeader) commentCountHeader.textContent = `Comments (${pagedComments.totalCount || 0})`;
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



    function setupNovelIndexEventListeners(novelId, initialData) {
        const bookmarkForm = document.getElementById('toggleBookmarkForm'); // Use ID
        if (bookmarkForm) {
            bookmarkForm.onsubmit = async (e) => {
                e.preventDefault();
                if (!isAuthenticated()) { window.location.href = `/Account/Login?returnUrl=${encodeURIComponent(window.location.pathname)}`; return; }
                try {
                    const resultData = await fetchData(`${API_BASE_URL}/ToggleBookmark/${novelId}`, { method: 'POST' });
                    // The API now returns { success: true, message: "...", data: { isBookmarked: true/false } }
                    // So resultData here IS the content of "data" from the API response (i.e., { isBookmarked: ... })

                    if (resultData && typeof resultData.isBookmarked !== 'undefined') { // Check if resultData and isBookmarked exist
                        showToast(resultData.message || (resultData.isBookmarked ? "Bookmarked!" : "Bookmark removed!"), 'success'); // Use API message or fallback

                        const button = bookmarkForm.querySelector('button');
                        const icon = button.querySelector('i');

                        // Clear existing text nodes, keep the icon
                        Array.from(button.childNodes).forEach(child => {
                            if (child.nodeType === Node.TEXT_NODE) {
                                button.removeChild(child);
                            }
                        });

                        if (resultData.isBookmarked) { // Use the new state from the API response
                            icon.className = 'bi bi-bookmark-check-fill';
                            button.appendChild(document.createTextNode(' Remove Bookmark'));
                        } else {
                            icon.className = 'bi bi-bookmark';
                            button.appendChild(document.createTextNode(' Add Bookmark'));
                        }
                    } else {
                        console.error("ToggleBookmark API response did not contain expected 'isBookmarked' data.", resultData);
                        showToast("Failed to update bookmark status correctly.", "error");
                    }
                } catch (error) { /* fetchData handles its own toast for network/parse errors */ }
            };
        }

        const commentForm = document.getElementById('novelCommentForm'); // Use ID
        if (commentForm) {
            commentForm.onsubmit = async (e) => {
                e.preventDefault();
                if (!isAuthenticated()) { return; }
                const content = commentForm.elements['Content'].value.trim();
                if (!content) { showToast('Comment cannot be empty.', 'warning'); return; }
                try {
                    const newCommentData = await fetchData(`${API_BASE_URL}/AddNovelComment/${novelId}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' }, // Ensure this for JSON body
                        body: JSON.stringify({ content })
                    });
                    showToast('Comment posted!', 'success');
                    commentForm.elements['Content'].value = '';
                    loadNovelIndexPage(novelId, 1);
                } catch (error) { /* handled */ }
            };
        }
    }

    // --- Novel Chapters Page (Novel/Chapters) ---
    let currentChaptersSearchTerm = '';

    async function loadNovelChaptersPage(page = 1, novelId, searchTerm = currentChaptersSearchTerm) {
        currentChaptersSearchTerm = searchTerm;

        console.log(`loadNovelChaptersPage: Called for page ${page}, novelId: ${novelId}, searchTerm: '${searchTerm}'`);
        try {
            const apiUrl = `${API_BASE_URL}/GetNovelChapters/${novelId}?page=${page}&searchTerm=${encodeURIComponent(searchTerm)}`;
            const apiResponse = await fetchData(apiUrl);

            if (!apiResponse || !apiResponse.success || !apiResponse.data ||
                !apiResponse.data.novel ||
                !apiResponse.data.chapters ||
                apiResponse.data.chapters.items === undefined) {
                console.error("loadNovelChaptersPage: Invalid or unsuccessful API response.", apiResponse);
                throw new Error("Failed to retrieve chapter data from API.");
            }

            const chaptersPageData = apiResponse.data;
            console.log("loadNovelChaptersPage: API data received:", chaptersPageData);

            populateNovelChaptersView(chaptersPageData); // Pass the whole payload

            renderPagination('chaptersPagination', chaptersPageData.chapters, loadNovelChaptersPage, novelId, searchTerm);
        } catch (error) {
            console.error("Error in loadNovelChaptersPage:", error);
            const chaptersContainer = document.getElementById('chaptersContainer');
            if (chaptersContainer) chaptersContainer.innerHTML = `<p class="text-danger text-center">${error.message || 'Failed to load chapters.'}</p>`;

            const paginationControls = document.getElementById('chaptersPagination');
            const pageInfoContainer = document.getElementById('chaptersPageInfo');
            if (paginationControls) paginationControls.innerHTML = '';
            if (pageInfoContainer) pageInfoContainer.innerHTML = '';
        }
    }

    async function purchaseNovelAccess(novelId, days = 1, eventSourceButton = null) { // Added eventSourceButton
        if (!isAuthenticated()) {
            showToast("Please log in to purchase access.", "warning");
            return;
        }
        if (days <= 0 || days > 30) {
            showToast("Please select a valid duration (1-30 days).", "warning");
            return;
        }
        console.log(`NovelViewManager: Attempting to purchase ${days} day(s) access for novel ${novelId} via API.`);

        let originalButtonContent = null;
        if (eventSourceButton) {
            originalButtonContent = eventSourceButton.innerHTML;
            eventSourceButton.disabled = true;
            eventSourceButton.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Purchasing...`;
        }

        try {
            const requestBody = {
                novelId: parseInt(novelId), // Ensure novelId is an integer
                days: parseInt(days)        // Ensure days is an integer
            };

            // Call the Wallet API to purchase novel access
            const apiResponse = await fetchData(`/api/WalletApi/PurchaseNovel`, {
                method: 'POST',
                // 'headers' will be added by fetchData, including Content-Type and CSRF
                body: JSON.stringify(requestBody)
            });

            // fetchData now returns the full response object { success, data, message }
            if (apiResponse.success) {
                showToast(apiResponse.message || "Novel access purchased successfully!", 'success');

                // Refresh the current novel page (Chapters or Read) to reflect new access
                // A simple way is to reload the page's data.
                const pathname = window.location.pathname.toLowerCase();
                if (pathname.includes('/novel/chapters/')) {
                    // We need the current search term if any for loadNovelChaptersPage
                    const searchInput = document.getElementById('chapterSearch');
                    const searchTerm = searchInput ? searchInput.value : '';
                    loadNovelChaptersPage(1, novelId, searchTerm); // Reload chapters page, page 1 with current search
                } else if (pathname.includes('/novel/read/')) {
                    // novelId for read page is from chapter.novel.id, chapterId is in URL
                    const chapterId = pathname.split('/').pop();
                    loadNovelReadPage(chapterId); // Reload read page
                } else {
                    window.location.reload(); // Fallback: full page reload
                }
            } else {
                // fetchData should have shown a toast if apiResponse.success was false.
                // No additional toast needed here.
                console.warn("PurchaseNovel API call reported failure:", apiResponse.message);
            }
        } catch (error) {
            // fetchData has already shown a toast for network/HTTP errors.
            console.error("Error purchasing novel access in purchaseNovelAccess:", error.message);
            // No additional showToast needed here.
        } finally {
            if (eventSourceButton) {
                eventSourceButton.disabled = false;
                eventSourceButton.innerHTML = originalButtonContent || "Purchase Access"; // Restore original
            }
        }
    }
    // Helper function to generate day selection dropdown and purchase UI
    function generatePurchaseUI(novelId, userWalletData, uiContextPrefix = 'chapters') {
        // ... (optionsHtml generation as before) ...
        const userCoins = userWalletData?.novelCoins ?? 0;
        let optionsHtml = '';
        for (let i = 1; i <= 30; i++) {
            optionsHtml += `<option value="${i}">${i} day${i > 1 ? 's' : ''} (${i} Coin${i > 1 ? 's' : ''})</option>`;
        }
        const html = `
        <div class="card shadow-sm mb-4 bg-dark text-light p-3">
            <h5 class="text-primary mb-3">Unlock Novel Access</h5>
            <p>Gain access to all chapters of this novel.</p>
            <div id="${uiContextPrefix}PurchaseFormContainer"> <!-- Changed form to div, button will trigger JS -->
                <div class="form-group mb-3">
                    <label for="${uiContextPrefix}PurchaseDaysSelect" class="form-label text-light">Select Duration:</label>
                    <select id="${uiContextPrefix}PurchaseDaysSelect" name="days" class="form-select bg-dark text-light">
                        ${optionsHtml}
                    </select>
                </div>
                <p>Your current coin balance: <strong>${userCoins} coins</strong>.</p>
                <p>Cost: <strong id="${uiContextPrefix}PurchaseCost">1 Coin</strong>.</p>
                <button type="button" class="btn btn-warning btn-lg w-100" id="${uiContextPrefix}PurchaseButton">
                    <i class="bi bi-cart-check-fill me-2"></i> Purchase Access
                </button>
                <div id="${uiContextPrefix}InsufficientFunds" class="alert alert-danger mt-2 d-none">Not enough coins.</div>
            </div>
        </div>
    `;

        return {
            html,
            attachListeners: (containerElement) => {
                const daysSelect = containerElement.querySelector(`#${uiContextPrefix}PurchaseDaysSelect`);
                const costDisplay = containerElement.querySelector(`#${uiContextPrefix}PurchaseCost`);
                const purchaseBtn = containerElement.querySelector(`#${uiContextPrefix}PurchaseButton`);
                const insufficientFundsAlert = containerElement.querySelector(`#${uiContextPrefix}InsufficientFunds`);

                if (!daysSelect || !costDisplay || !purchaseBtn || !insufficientFundsAlert) {
                    console.error(`One or more UI elements for purchase not found with prefix: ${uiContextPrefix} in attachListeners`);
                    return;
                }

                const updatePurchaseState = () => { /* ... same as before ... */
                    const selectedDays = parseInt(daysSelect.value);
                    const cost = selectedDays;
                    costDisplay.textContent = `${cost} Coin${cost !== 1 ? 's' : ''}`;
                    if (userCoins < cost) {
                        purchaseBtn.disabled = true;
                        insufficientFundsAlert.classList.remove('d-none');
                    } else {
                        purchaseBtn.disabled = false;
                        insufficientFundsAlert.classList.add('d-none');
                    }
                };

                daysSelect.addEventListener('change', updatePurchaseState);
                purchaseBtn.addEventListener('click', function () { // Pass 'this' (the button)
                    const selectedDays = parseInt(daysSelect.value);
                    NovelViewManager.purchaseNovelAccess(novelId, selectedDays, this);
                });
                updatePurchaseState();
            }
        };
    }

    function populateNovelChaptersView(chaptersPageData) {
        // Now, chaptersPageData is the NovelChaptersPayload object passed from loadNovelChaptersPage
        const novel = chaptersPageData.novel;
        const pagedChapters = chaptersPageData.chapters;
        const userWallet = chaptersPageData.userWallet;
        const hasAccess = chaptersPageData.hasAccess;

        console.log("populateNovelChaptersView: Data received:", chaptersPageData); // This log should now make sense

        if (!novel) {
            console.error("populateNovelChaptersView: novel object is missing in chaptersPageData.");
            // Handle error, maybe clear relevant UI parts or show specific message
            document.getElementById('novelTitleHeader').textContent = 'Error Loading Novel Title';
            document.getElementById('chaptersContainer').innerHTML = '<p class="text-danger text-center">Error: Novel details missing.</p>';
            return;
        }
        if (!pagedChapters) {
            console.error("populateNovelChaptersView: chapters object (PagedList) is missing in chaptersPageData.");
            document.getElementById('chaptersContainer').innerHTML = '<p class="text-danger text-center">Error: Chapter list missing.</p>';
            return;
        }


        document.title = `${novel.title} - Chapters`;

        const novelTitleHeader = document.getElementById('novelTitleHeader');
        if (novelTitleHeader) novelTitleHeader.textContent = novel.title;
        else console.error("novelTitleHeader not found");

        const novelLink = document.getElementById('novelLink');
        if (novelLink) {
            novelLink.textContent = novel.title;
            novelLink.href = `/Novel/Index/${novel.id}`;
        } else console.error("novelLink (breadcrumb) not found");

        const accessBadge = document.getElementById('accessBadge');
        if (accessBadge) {
            if (hasAccess || isAdmin()) {
                accessBadge.className = 'badge bg-success';
                accessBadge.innerHTML = '<i class="bi bi-unlock"></i> Full Access';
            } else {
                accessBadge.className = 'badge bg-danger';
                accessBadge.innerHTML = '<i class="bi bi-lock-fill"></i> Access Restricted';
            }
        } else console.error("accessBadge not found");

        const purchaseSectionContainer = document.getElementById('purchaseSection');
        if (purchaseSectionContainer) {
            if (!hasAccess && !isAdmin()) {
                purchaseSectionContainer.style.display = 'block';
                if (isAuthenticated() && userWallet) {
                    const purchaseUI = generatePurchaseUI(novel.id, userWallet, 'chapters');
                    purchaseSectionContainer.innerHTML = purchaseUI.html;
                    purchaseUI.attachListeners(purchaseSectionContainer);
                } else if (isAuthenticated() && !userWallet) {
                    purchaseSectionContainer.innerHTML = `<div class="alert alert-info text-center"><p class="text-info">Loading your wallet information...</p></div>`;
                } else {
                    purchaseSectionContainer.innerHTML = `
                    <div class="alert alert-info text-center">
                         <p>Please <a href="/Account/Login?returnUrl=${encodeURIComponent(window.location.pathname + window.location.search)}">log in</a> to purchase access.</p>
                    </div>`;
                }
            } else {
                purchaseSectionContainer.innerHTML = '';
                purchaseSectionContainer.style.display = 'none';
            }
        } else {
            console.warn("'purchaseSection' not found on Chapters page.");
        }

        const chaptersContainer = document.getElementById('chaptersContainer');
        if (chaptersContainer) {
            chaptersContainer.innerHTML = '';
            if (pagedChapters.items && pagedChapters.items.length > 0) {
                pagedChapters.items.forEach(ch => {
                    const isAccessible = hasAccess || isAdmin();
                    chaptersContainer.innerHTML += `
                    <a href="${isAccessible ? `/Novel/Read/${ch.id}` : '#'}" 
                       class="list-group-item list-group-item-action d-flex justify-content-between align-items-center ${!isAccessible ? 'disabled-chapter' : ''}"
                       ${!isAccessible ? `onclick="event.preventDefault(); showToast('Access restricted. Purchase the novel to read.', 'warning');"` : ''}>
                        <span>Chapter ${ch.chapterNumber}: ${escapeHtml(ch.title)}</span>
                        <small class="text-muted">${formatDate(ch.releaseDate, { year: 'numeric', month: 'short', day: 'numeric' })}</small>
                    </a>`;
                });
            } else {
                chaptersContainer.innerHTML = '<div class="text-center p-4"><p class="text-muted mb-0">No chapters found for this search.</p></div>';
            }
        } else console.error("chaptersContainer not found");

        // renderPagination for chapters still needs novelId and searchTerm if its callback (loadNovelChaptersPage) requires them.
        // The current loadNovelChaptersPage is: loadNovelChaptersPage(page = 1, novelId, searchTerm = currentChaptersSearchTerm)
        // So, we pass novel.id and currentChaptersSearchTerm
        renderPagination('chaptersPagination', pagedChapters, loadNovelChaptersPage, novel.id, currentChaptersSearchTerm);
    }

    function setupNovelChaptersEventListeners(novelId, initialSearchTerm) {
        currentChaptersSearchTerm = initialSearchTerm || '';
        const searchInput = document.getElementById('chapterSearch');
        const searchButton = document.getElementById('chapterSearchButton');

        if (searchInput) searchInput.value = currentChaptersSearchTerm;

        if (searchButton && searchInput) {
            // Pass novelId correctly
            searchButton.onclick = () => loadNovelChaptersPage(1, novelId, searchInput.value.trim());
            searchInput.onkeypress = (e) => { if (e.key === 'Enter') loadNovelChaptersPage(1, novelId, searchInput.value.trim()); };
        }
        // Pass novelId correctly for initial load
        loadNovelChaptersPage(1, novelId, currentChaptersSearchTerm);
    }


    async function purchaseNovel(novelId, cost) {
        if (!isAuthenticated()) { showToast("Please log in to purchase.", "warning"); return; }
        showToast(`Purchase attempt for novel ${novelId}. API endpoint for this is needed.`, "info");
         try {
             const csrfTokenVal = getCsrfToken();
             const result = await fetchData(`/api/WalletApi/PurchaseNovel/${novelId}`, { // Example API endpoint
                 method: 'POST',
                 headers: { 'Content-Type': 'application/json', 'RequestVerificationToken': csrfTokenVal },
                 body: JSON.stringify({ cost: cost }) 
             });
             if(result.success) {
                 showToast("Novel purchased successfully!", "success");
                 loadNovelChaptersPage(novelId, 1, currentChaptersSearchTerm); // Refresh chapter list to show access
             }
         } catch (error) { /* fetchData handles toast */ }
    }
    // Specific function to load ONLY comments for the Read page
    async function loadChapterReadComments(page, chapterId) {
        try {
            const apiResponse = await fetchData(`${API_BASE_URL}/GetChapterForRead/${chapterId}?commentPage=${page}`);
            if (apiResponse && apiResponse.success && apiResponse.data && apiResponse.data.comments) {
                renderChapterCommentsList(apiResponse.data.comments);
                renderPagination('commentsPagination', apiResponse.data.comments, loadChapterReadComments, chapterId);
            } else {
                console.error("Failed to fetch chapter comments or comments data missing for page:", page);
                showToast("Could not load comments for this page.", "error");
            }
        } catch (error) {
            showToast("Failed to load comments for this page.", "error");
        }
    }
    // --- Novel Read Page (Novel/Read) ---
    async function loadNovelReadPage(chapterId) {
        try {
            const apiResponse = await fetchData(`${API_BASE_URL}/GetChapterForRead/${chapterId}?commentPage=1`);
            console.log("API Response for Read Page:", apiResponse);

            if (!apiResponse || !apiResponse.success || !apiResponse.data ||
                !apiResponse.data.chapter || !apiResponse.data.chapter.novel ||
                !apiResponse.data.comments || apiResponse.data.comments.items === undefined) {
                console.error("loadNovelReadPage: Invalid or unsuccessful API response.", apiResponse);
                throw new Error("Invalid data received from server for chapter read page.");
            }

            const chapterReadData = apiResponse.data; // This is ChapterReadPayload
            console.log("loadNovelReadPage: Extracted chapterReadData:", chapterReadData);

            populateNovelReadView(chapterReadData);
            setupNovelReadEventListeners(chapterId, chapterReadData);

            if ((chapterReadData.hasAccess || isAdmin()) && chapterReadData.comments) {
                renderPagination('commentsPagination', chapterReadData.comments, loadChapterReadComments, chapterId);
            }

        } catch (error) {
            const chapterContentEl = document.getElementById('chapterContent');
            if (chapterContentEl) chapterContentEl.innerHTML = '<p class="text-danger text-center">Failed to load chapter.</p>';
            else console.error("Chapter content element not found to display error.");
        }   
    }

    function populateNovelReadView(data) {
        const novel = data.chapter.novel;

        const contentDiv = document.getElementById('chapterContent');
        if (contentDiv) {
            if (data.hasAccess || isAdmin()) {
                let formattedContent = data.chapter.content;
                formattedContent = formattedContent.replace(/\r\n/g, '<br>').replace(/\n/g, '<br>');
                contentDiv.innerHTML = formattedContent;
            } else if (data.chapter.content === "ACCESS_DENIED_PLACEHOLDER") {
                let purchaseUIHtml;
                if (isAuthenticated() && data.userWallet) {
                    const purchaseUI = generatePurchaseUI(novel.id, data.userWallet, 'read');
                    purchaseUIHtml = purchaseUI.html; // Get the HTML string
                    // We'll attach listeners after setting innerHTML
                } else if (isAuthenticated() && !data.userWallet) {
                    purchaseUIHtml = `<p class="text-info mt-3">Loading wallet information...</p>`;
                } else {
                    purchaseUIHtml =
                        `<a href="/Account/Login?returnUrl=${encodeURIComponent(window.location.pathname + window.location.search)}" class="btn btn-primary btn-lg mt-3">
                            <i class="bi bi-box-arrow-in-right me-2"></i>Log In to Purchase
                         </a>`;
                }

                contentDiv.innerHTML = `
                    <div class="alert alert-warning text-center p-4"> 
                        <h4 class="alert-heading"><i class="bi bi-lock-fill me-2"></i> Access Restricted</h4>
                        <p class="lead">You need to purchase access to read this chapter's content.</p>
                        ${isAuthenticated() && data.userWallet ? `<p class="mb-3">Your current coin balance: <strong>${data.userWallet.novelCoins} coins</strong>.</p>` : ''}
                        <hr class="my-3">
                        <div id="readPagePurchaseUiContainer">
                          <button
                            type="button"
                            class="btn btn-warning w-100 py-2 d-flex align-items-center justify-content-center"
                            id="PurchaseButton"
                            onclick="window.location.href='/Novel/Chapters/${novel.id}'"
                          >
                            <i class="bi bi-cart-check-fill me-2 fs-5 align-middle"></i>
                            <span class="align-middle">Purchase Access</span>
                          </button>
                        </div>
                    </div>`;

                // Now attach listeners if the UI was generated
                //if (isAuthenticated() && data.userWallet) {
                //    const purchaseUiContainer = contentDiv.querySelector('#readPagePurchaseUiContainer');
                //    if (purchaseUiContainer) { // Check if the container exists
                //        const purchaseUI = generatePurchaseUI(novel.id, data.userWallet, 'read'); // Call again to get attachListeners
                //        purchaseUI.attachListeners(purchaseUiContainer); // Pass the container where the form was injected
                //    }
                //}

            } else {
                contentDiv.innerHTML = '<p class="text-warning text-center">Content not available or access restricted.</p>';
            }
        } else console.error("chapterContent element not found");
        // ... (rest of populateNovelReadView for comments, etc.)
        document.title = `${novel.title} - ${data.chapter.title}`;

        const setLink = (id, href, textContent, disabled = false) => {
            const link = document.getElementById(id);
            if (link) {
                link.href = href;
                if (textContent) link.textContent = textContent;
                if (disabled) link.classList.add('disabled'); else link.classList.remove('disabled');
            } else console.error(`${id} element not found`);
        };

        setLink('novelLink', `/Novel/Index/${novel.id}`, novel.title);
        setLink('chaptersLink', `/Novel/Chapters/${novel.id}`);
        const chapterTitleBreadcrumb = document.getElementById('chapterTitleBreadcrumb');
        if (chapterTitleBreadcrumb) chapterTitleBreadcrumb.textContent = `Chapter ${data.chapter.chapterNumber}`; else console.error("chapterTitleBreadcrumb not found");

        const chapterTitleEl = document.getElementById('chapterTitle');
        if (chapterTitleEl) chapterTitleEl.textContent = data.chapter.title; else console.error("chapterTitle not found");

        setLink('prevChapter', data.previousChapterId ? `/Novel/Read/${data.previousChapterId}` : '#', null, !data.previousChapterId);
        const prevChapterLink = document.getElementById('prevChapter');
        if (prevChapterLink) prevChapterLink.innerHTML = `<i class="bi bi-chevron-left"></i> Previous`;

        setLink('nextChapter', data.nextChapterId ? `/Novel/Read/${data.nextChapterId}` : '#', null, !data.nextChapterId);
        const nextChapterLink = document.getElementById('nextChapter');
        if (nextChapterLink) nextChapterLink.innerHTML = `Next <i class="bi bi-chevron-right"></i>`;

        setLink('prevChapterBottom', data.previousChapterId ? `/Novel/Read/${data.previousChapterId}` : '#', null, !data.previousChapterId);
        const prevChapterBottomLink = document.getElementById('prevChapterBottom');
        if (prevChapterBottomLink) prevChapterBottomLink.innerHTML = `<i class="bi bi-chevron-left"></i> Previous`;

        setLink('nextChapterBottom', data.nextChapterId ? `/Novel/Read/${data.nextChapterId}` : '#', null, !data.nextChapterId);
        const nextChapterBottomLink = document.getElementById('nextChapterBottom');
        if (nextChapterBottomLink) nextChapterBottomLink.innerHTML = `Next <i class="bi bi-chevron-right"></i>`;

        setLink('chapterListLink', `/Novel/Chapters/${novel.id}`);
        setLink('novelDetailsLink', `/Novel/Index/${novel.id}`);
        const commentsSection = document.getElementById('commentsSection');
        if (commentsSection) {
            if (data.hasAccess || isAdmin()) {
                commentsSection.style.display = 'block';
                const commentCountEl = document.getElementById('commentCount');
                if (commentCountEl && data.comments) commentCountEl.textContent = data.comments.totalCount;
                else if (commentCountEl) commentCountEl.textContent = "0";
                else console.error("commentCount element not found");

                const commentFormContainer = document.getElementById('commentFormContainer');
                if (commentFormContainer) {
                    if (isAuthenticated()) {
                        commentFormContainer.innerHTML = `
                            <form id="chapterCommentForm" class="mb-3">
                                <div class="mb-2">
                                    <textarea name="Content" class="form-control" rows="3" placeholder="Add your comment..."></textarea>
                                </div>
                                <div class="d-flex justify-content-end">
                                    <button type="submit" class="btn btn-primary"><i class="bi bi-send"></i> Post Comment</button>
                                </div>
                            </form>`;
                    } else {
                        commentFormContainer.innerHTML = `<div class="alert alert-info">
                            <a href="/Account/Login?returnUrl=${encodeURIComponent(window.location.pathname + window.location.search)}">Log in</a> to comment.
                        </div>`;
                    }
                } else console.error("commentFormContainer not found");

                // Render the first page of comments that came with the initial 'data'
                if (data.comments) {
                    renderChapterCommentsList(data.comments);
                    // The setup of pagination is now done in loadNovelReadPage *after* this function
                    // to ensure it uses loadChapterReadComments.
                } else {
                    const commentsListContainer = document.getElementById('commentsList');
                    if (commentsListContainer) commentsListContainer.innerHTML = '<p class="text-muted text-center py-3">Could not load comments.</p>';
                }
            } else {
                commentsSection.style.display = 'none';
            }
        } else console.error("commentsSection not found");
    }

    function renderChapterCommentsList(pagedComments) {
        const commentsContainer = document.getElementById('commentsList');
        if (!commentsContainer) { console.error("commentsList not found"); return; }
        commentsContainer.innerHTML = '';
        if (pagedComments.items && pagedComments.items.length > 0) {
            pagedComments.items.forEach(comment => {
                commentsContainer.innerHTML += `
                    <div class="list-group-item border-bottom py-3"> 
                        <div class="d-flex w-100 justify-content-between">
                            <div class="d-flex align-items-center">
                                <img src="${comment.user.profileImage || '/images/default-avatar.png'}" class="rounded-circle me-2" alt="profile" width="30" height="30" />
                                <h6 class="mb-0">${comment.user.displayName}</h6>
                            </div>
                            <small class="text-muted">${formatDate(comment.createdAt)}</small>
                        </div>
                        <p class="mt-2 mb-0">${escapeHtml(comment.content)}</p>
                    </div>`;
            });
        } else {
            commentsContainer.innerHTML = '<p class="text-muted text-center py-3">No comments yet.</p>';
        }
        const commentCountHeader = document.getElementById('commentCount');
        if (commentCountHeader) commentCountHeader.textContent = pagedComments.totalCount || 0;
    }
    function setupNovelReadEventListeners(chapterId, initialData) { // initialData might be useful here
        const commentForm = document.getElementById('chapterCommentForm');
        if (commentForm) {
            commentForm.onsubmit = async (e) => {
                e.preventDefault();
                if (!isAuthenticated()) return;
                const content = commentForm.elements['Content'].value.trim();
                if (!content) { showToast('Comment cannot be empty.', 'warning'); return; }
                try {
                    const newComment = await fetchData(`${API_BASE_URL}/AddChapterComment/${chapterId}`, {
                        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content })
                    });
                    showToast('Comment posted!', 'success');
                    commentForm.elements['Content'].value = '';
                    loadChapterReadComments(1, chapterId); // Reload first page of comments using the specific loader
                } catch (error) { /* error already toasted by fetchData */ }
            };
        }
    }

    // --- Novel Reviews Page (Novel/Reviews) ---
    async function loadNovelReviewsPage(novelId) {
        try {
            const apiResponse = await fetchData(`${API_BASE_URL}/GetNovelReviews/${novelId}?reviewPage=1`);
            console.log("API Response for Reviews Page:", apiResponse);

            if (!apiResponse || !apiResponse.success || !apiResponse.data ||
                !apiResponse.data.novel || !apiResponse.data.reviews ||
                apiResponse.data.reviews.items === undefined) {
                console.error("loadNovelReviewsPage: Invalid or unsuccessful API response.", apiResponse);
                throw new Error("Invalid data received from server for reviews page.");
            }

            const novelReviewsData = apiResponse.data; // This is NovelReviewsPayload
            console.log("loadNovelReviewsPage: Extracted novelReviewsData:", novelReviewsData);

            populateNovelReviewsView(novelReviewsData);
            setupNovelReviewsEventListeners(novelId, novelReviewsData);
        } catch (error) {
            const reviewsCol = document.querySelector('.col-md-8');
            if (reviewsCol) reviewsCol.innerHTML = '<p class="text-danger text-center">Failed to load reviews page.</p>';
            else console.error("Main reviews column not found to display error.");
        }
    }

    async function loadNovelReviewsList(page, novelId) {
        try {
            const apiResponse = await fetchData(`${API_BASE_URL}/GetNovelReviews/${novelId}?reviewPage=${page}`);
            if (apiResponse && apiResponse.success && apiResponse.data && apiResponse.data.reviews) {
                renderReviewsList(apiResponse.data.reviews);
                renderPagination('reviewsPagination', apiResponse.data.reviews, loadNovelReviewsList, novelId);
            } else {
                console.error("Failed to fetch reviews list or reviews data missing for page:", page);
                showToast("Could not load reviews for this page.", "error");
            }
        } catch (error) {
            showToast("Failed to load reviews for this page.", "error");
        }
    }

    function populateNovelReviewsView(data) { // This function sets up the whole review page initially
        const novel = data.novel;
        document.title = `${novel.title} - Reviews`;

        const setLinkText = (id, href, text, removeDisabled = true) => {
            const link = document.getElementById(id);
            if (link) {
                link.href = href;
                if (text) link.textContent = text;
                if (removeDisabled) link.classList.remove('disabled');
            }
            else console.error(`Element with ID '${id}' not found in populateNovelReviewsView.`);
        };

        setLinkText('novelLink', `/Novel/Index/${novel.id}`, novel.title);

        const novelCover = document.getElementById('novelCover');
        const coverPlaceholder = document.querySelector('.novel-cover-placeholder'); // Assuming only one such placeholder on this page
        if (novelCover) {
            novelCover.src = novel.coverImage || '/images/placeholder-image.png';
            novelCover.alt = `${novel.title} Cover`;

            if (novel.coverImage) {
                novelCover.style.display = '';
                if (coverPlaceholder) coverPlaceholder.style.display = 'none';
            } else {
                novelCover.style.display = 'none';
                if (coverPlaceholder) coverPlaceholder.style.display = '';
            }
        } else console.error("novelCover not found");


        const novelTitleEl = document.getElementById('novelTitle');
        if (novelTitleEl) novelTitleEl.textContent = novel.title; else console.error("novelTitle (in review sidebar) not found");

        const novelAuthorEl = document.getElementById('novelAuthor');
        if (novelAuthorEl) novelAuthorEl.textContent = `by ${novel.authorName}`; else console.error("novelAuthor (in review sidebar) not found");


        const ratingDiv = document.getElementById('novelRating');
        const ratingTextInfo = document.getElementById('novelRatingTextInfo');

        if (ratingDiv) {
            ratingDiv.innerHTML = '';
            for (let i = 1; i <= 5; i++) {
                ratingDiv.innerHTML += `<i class="bi ${i <= Math.round(novel.averageRating) ? 'bi-star-fill text-warning' : 'bi-star'}"></i>`;
            }
        } else console.error("novelRating (star container) not found");

        if (ratingTextInfo && data.reviews) { // Make sure data.reviews exists for totalCount
            ratingTextInfo.textContent = `${novel.averageRating.toFixed(1)}/5.0 (${data.reviews.totalCount} Reviews)`;
        } else {
            console.error("novelRatingTextInfo not found or reviews data missing for count.");
            if (ratingTextInfo) ratingTextInfo.textContent = `${novel.averageRating.toFixed(1)}/5.0 (N/A Reviews)`;
        }

        setLinkText('novelDetailsLink', `/Novel/Index/${novel.id}`);
        setLinkText('chapterListLink', `/Novel/Chapters/${novel.id}`);


        const reviewFormContainer = document.getElementById('reviewFormContainer');
        if (reviewFormContainer) {
            if (isAuthenticated()) {
                const userReview = data.userReview; // userReview can be null if user hasn't reviewed
                reviewFormContainer.innerHTML = `
                    <form id="novelReviewForm">
                        <!-- CSRF token should be handled by fetchData if needed, or added globally -->
                        <div class="mb-3">
                            <label class="form-label">Your Rating</label>
                            <div id="reviewRatingStarsInteractive" class="star-rating mb-2 fs-4">
                                ${[1, 2, 3, 4, 5].map(star => `<i class="bi bi-star-fill" data-value="${star}" style="cursor:pointer; color: ${userReview && star <= userReview.rating ? '#ffc107' : '#ccc'};"></i>`).join('')}
                            </div>
                            <input type="hidden" name="Rating" id="reviewRatingValue" value="${userReview ? userReview.rating : '0'}">
                        </div>
                        <div class="mb-3">
                            <label for="reviewContent" class="form-label">Your Review</label>
                            <textarea name="Content" id="reviewContent" class="form-control bg-dark text-light" rows="4" placeholder="Share your detailed thoughts...">${userReview ? escapeHtml(userReview.content) : ''}</textarea>
                        </div>
                        <button type="submit" class="btn btn-success">${data.hasUserReviewed ? 'Update Review' : 'Submit Review'}</button>
                    </form>`;
            } else {
                reviewFormContainer.innerHTML = `<div class="alert alert-info"><a href="/Account/Login?returnUrl=${encodeURIComponent(window.location.pathname + window.location.search)}">Log in</a> to write a review.</div>`;
            }
        } else console.error("reviewFormContainer not found");

        const reviewCountEl = document.getElementById('reviewCount');
        if (reviewCountEl && data.reviews) reviewCountEl.textContent = data.reviews.totalCount;
        else if (reviewCountEl) reviewCountEl.textContent = "N/A";
        else console.error("reviewCount (header) not found");

        // Render the first page of reviews that came with the initial 'data'
        if (data.reviews) {
            renderReviewsList(data.reviews);
            // Setup pagination to use loadNovelReviewsList for subsequent pages
            renderPagination('reviewsPagination', data.reviews, loadNovelReviewsList, novel.id);
        } else {
            // Handle case where initial data.reviews is missing
            const reviewsListContainer = document.getElementById('reviewsList');
            if (reviewsListContainer) reviewsListContainer.innerHTML = '<p class="text-muted text-center py-3">Could not load reviews.</p>';
        }
    }

    function setupNovelReviewsEventListeners(novelId, initialData) {
        const reviewForm = document.getElementById('novelReviewForm');
        if (reviewForm) {
            const stars = reviewForm.querySelectorAll('#reviewRatingStarsInteractive i');
            const ratingInput = document.getElementById('reviewRatingValue');
            if (stars.length > 0 && ratingInput) {
                stars.forEach(star => {
                    star.addEventListener('mouseover', () => stars.forEach(s => s.style.color = (s.dataset.value <= star.dataset.value) ? '#ffc107' : '#ccc'));
                    star.addEventListener('mouseout', () => stars.forEach(s => s.style.color = (s.dataset.value <= ratingInput.value) ? '#ffc107' : '#ccc'));
                    star.addEventListener('click', () => {
                        ratingInput.value = star.dataset.value;
                        stars.forEach(s => s.style.color = (s.dataset.value <= ratingInput.value) ? '#ffc107' : '#ccc');
                    });
                });
            }

            reviewForm.onsubmit = async (e) => {
                e.preventDefault();
                if (!isAuthenticated()) return;
                const rating = parseInt(ratingInput.value);
                const content = reviewForm.elements['Content'].value.trim();

                // Check if it's a new review or an update.
                // For new reviews (initialData.hasUserReviewed is false), rating is mandatory.
                // For updates, a rating of 0 might mean "keep existing rating" - your API needs to handle this,
                // or the UI should prevent submitting 0 if it's not allowed.
                // For simplicity, let's assume if rating is 0 on an update, it's an error for now, or it uses the previously set rating.
                // The current form always sends a rating (default 0 if not clicked).

                if (rating === 0 && !initialData.hasUserReviewed) {
                    showToast('Please select a rating for your new review.', 'warning'); return;
                }
                if (rating !== 0 && (rating < 1 || rating > 5)) {
                    showToast('Rating must be between 1 and 5.', 'warning'); return;
                }
                if (!content) { showToast('Review content cannot be empty.', 'warning'); return; }
                try {
                    await fetchData(`${API_BASE_URL}/SubmitReview`, {
                        method: 'POST', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ novelId, rating: rating === 0 ? initialData.userReview?.rating : rating, content }) // Send existing rating if 0 and updating
                    });
                    showToast('Review submitted!', 'success');
                    loadNovelReviewsList(1, novelId); // Use the specific list loader for page 1
                    // Also, you might want to refresh the sidebar novel rating after a review submission
                    // This would involve another small fetch or updating based on the new average if the API returned it.
                    // For now, just reloading the list.
                } catch (error) { /* error already toasted by fetchData */ }
            };
        }
    }

    function renderReviewsList(pagedReviews) {
        const reviewsContainer = document.getElementById('reviewsList');
        if (!reviewsContainer) { console.error("reviewsList container not found"); return; }
        reviewsContainer.innerHTML = '';
        if (pagedReviews.items && pagedReviews.items.length > 0) {
            pagedReviews.items.forEach(review => {
                reviewsContainer.innerHTML += `
                    <div class="card mb-3 bg-secondary">
                        <div class="card-body">
                            <div class="d-flex justify-content-between">
                                <div class="d-flex align-items-center">
                                    <img src="${review.user.profileImage || '/images/default-avatar.png'}" class="rounded-circle me-2" alt="profile" width="35" height="35">
                                    <h6 class="card-title mb-0 text-light">${review.user.displayName}</h6>
                                </div>
                                <small class="text-light">${formatDate(review.createdAt)}</small>
                            </div>
                            <div class="my-2">
                                ${[1, 2, 3, 4, 5].map(s => `<i class="bi ${s <= review.rating ? 'bi-star-fill text-warning' : 'bi-star text-muted'}"></i>`).join('')}
                            </div>
                            <p class="card-text text-light">${escapeHtml(review.content)}</p>
                        </div>
                    </div>`;
            });
        } else {
            reviewsContainer.innerHTML = '<p class="text-muted text-center py-3">No reviews yet for this novel.</p>';
        }
        const reviewCountHeader = document.getElementById('reviewCount');
        if (reviewCountHeader) reviewCountHeader.textContent = pagedReviews.totalCount || 0;
    }
    function setupNovelReviewsEventListeners(novelId, initialData) {
        const reviewForm = document.getElementById('novelReviewForm');
        if (reviewForm) {
            const stars = reviewForm.querySelectorAll('#reviewRatingStarsInteractive i');
            const ratingInput = document.getElementById('reviewRatingValue');
            if (stars.length > 0 && ratingInput) { // Ensure elements exist
                stars.forEach(star => {
                    star.addEventListener('mouseover', () => stars.forEach(s => s.style.color = (s.dataset.value <= star.dataset.value) ? '#ffc107' : '#ccc'));
                    star.addEventListener('mouseout', () => stars.forEach(s => s.style.color = (s.dataset.value <= ratingInput.value) ? '#ffc107' : '#ccc'));
                    star.addEventListener('click', () => {
                        ratingInput.value = star.dataset.value;
                        stars.forEach(s => s.style.color = (s.dataset.value <= ratingInput.value) ? '#ffc107' : '#ccc');
                    });
                });
            }


            reviewForm.onsubmit = async (e) => {
                e.preventDefault();
                if (!isAuthenticated()) return;
                const rating = parseInt(ratingInput.value);
                const content = reviewForm.elements['Content'].value.trim();
                if (rating === 0 && !initialData.hasUserReviewed) { // For new reviews, rating is mandatory
                    showToast('Please select a rating.', 'warning'); return;
                }
                if (rating < 1 || rating > 5) { // Always validate range if a rating is given
                    showToast('Rating must be between 1 and 5.', 'warning'); return;
                }
                if (!content) { showToast('Review content cannot be empty.', 'warning'); return; }
                try {
                    await fetchData(`${API_BASE_URL}/SubmitReview`, {
                        method: 'POST', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ novelId, rating, content })
                    });
                    showToast('Review submitted!', 'success');
                    loadNovelReviewsPage(novelId, 1);
                } catch (error) { /* ... */ }
            };
        }
    }

    // --- Global Initializer for Views ---
    function init() {
        getCsrfToken();
        if (!document.getElementById('toast-container')) createToastContainer();

        const pathname = window.location.pathname.toLowerCase();
        const novelId = window.viewData?.novelId;
        const chapterId = window.viewData?.chapterId;
        const initialSearchTerm = window.viewData?.initialSearchTerm;

        if (pathname.startsWith('/novel/index/') && novelId) {
            loadNovelIndexPage(novelId);
        } else if (pathname.startsWith('/novel/chapters/') && novelId) {
            setupNovelChaptersEventListeners(novelId, initialSearchTerm);
        } else if (pathname.startsWith('/novel/read/') && chapterId) {
            loadNovelReadPage(chapterId);
        } else if (pathname.startsWith('/novel/reviews/') && novelId) {
            loadNovelReviewsPage(novelId);
        }
    }

    return {
        init: init, // Make init public
        purchaseNovelAccess: purchaseNovelAccess // Make purchaseNovelAccess public
    };
})();

document.addEventListener('DOMContentLoaded', function () {
    // This script block in your Razor view sets window.authInfo and window.viewData
    // Ensure it runs BEFORE this DOMContentLoaded listener for NovelViewManager
    if (window.authInfo && window.viewData) {
        NovelViewManager.init();
    } else {
        console.warn('NovelViewManager: window.authInfo or window.viewData not set at DOMContentLoaded. NovelViewManager will not initialize.');
    }
});

// CSS for Toasts 
const style = document.createElement('style');
style.textContent = `
    #toast-container { position: fixed; top: 20px; right: 20px; z-index: 1050; display: flex; flex-direction: column; gap: 10px; }
    .toast-message { padding: 10px 15px; border-radius: 5px; color: white; opacity: 0; transform: translateX(100%); transition: opacity 0.3s ease, transform 0.3s ease; min-width: 250px; box-shadow: 0 2px 10px rgba(0,0,0,0.2); }
    .toast-message.show { opacity: 1; transform: translateX(0); }
    .toast-info { background-color: #0dcaf0; }
    .toast-success { background-color: #198754; }
    .toast-warning { background-color: #ffc107; color: #333 }
    .toast-error { background-color: #dc3545; }
    .disabled-chapter { cursor: not-allowed !important; opacity: 0.6; }
    .star-rating i:hover { color: #ffd700 !important; } 
    .placeholder-glow .placeholder { animation: placeholder-glow 2s ease-in-out infinite; background-color: #6c757d; }
`;
document.head.appendChild(style);