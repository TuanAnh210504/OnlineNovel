(function ($) {
    'use strict';

    const csrfToken = $('meta[name="csrf-token"]').attr('content');
    // Ensure ChapterApiClient is loaded before this script.

    function displayStatusMessage(containerId, message, isSuccess = true) {
        const alertClass = isSuccess ? 'alert-success' : 'alert-danger';
        $(`#${containerId}`).html(`
            <div class="alert ${alertClass} alert-dismissible fade show" role="alert">
                ${message}
                <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
            </div>`).show();
    }

    function clearFieldErrors() {
        $('.field-validation-error').text('').hide();
        $('.form-control.input-validation-error').removeClass('input-validation-error');
    }

    function displayFieldErrors(errors, formType = '') { // formType can be 'Create' or 'Edit' to form IDs
        clearFieldErrors();
        for (const fieldNameInError in errors) {
            if (errors.hasOwnProperty(fieldNameInError)) {
                // Construct the ID of the input and error span based on convention
                // e.g., if fieldNameInError is "ChapterNumber" and formType is "Edit", look for #chapterNumberEdit and #chapterNumberEditError
                let baseId = fieldNameInError.charAt(0).toLowerCase() + fieldNameInError.slice(1);
                if (formType) { // Append form type if provided (e.g., "Create", "Edit")
                    baseId += formType;
                }

                const fieldInput = $(`#${baseId}`);
                const fieldErrorSpan = $(`#${baseId}Error`);
                const errorMessages = errors[fieldNameInError];

                if (fieldErrorSpan.length) {
                    fieldErrorSpan.text(errorMessages.join(' ')).show();
                } else {
                    console.warn(`No error span found with expected ID: #${baseId}Error`);
                    // Fallback to general error display if no specific span
                    displayStatusMessage('statusMessageContainer' + (formType || ''), errorMessages.join(' '), false);
                }

                if (fieldInput.length && fieldInput.is('input, textarea, select')) {
                    fieldInput.addClass('input-validation-error');
                } else if (fieldNameInError === "SelectedGenres") { // Special for Select2
                    $(`#SelectedGenres${formType}`).next('.select2-container').addClass('input-validation-error');
                }
                else {
                    console.warn(`No input field found with expected ID: #${baseId}`);
                }
            }
        }
    }


    // --- Index Page ---
    window.initChapterIndexPage = function (initialNovelId, initialPage, initialSort, initialSearchTerm, initialSearchType) {
        const novelId = parseInt(initialNovelId);
        if (isNaN(novelId) || novelId <= 0) {
            displayStatusMessage('statusMessageContainer', 'Invalid Novel ID provided.', false);
            return;
        }
        const applySearchButton = $('#applySearchChapter');
        const searchForm = $('#searchFormChapter');
        const tableBody = $('#chaptersTableBody');
        const searchInput = $('#searchStringChapter'); // Corrected ID
        const searchTypeSelect = $('#searchTypeChapter'); // Corrected ID
        const sortOrderSelect = $('#sortOrderChapter');   // Corrected ID
        const totalChaptersSpan = $('#totalChaptersCount'); // Corrected ID
        const novelTitleHeader = $('#novelTitleHeader');
        const loadingIndicator = $('#loadingIndicatorChapters');
        const paginationContainer = $('#paginationNavChapters'); // Corrected ID

        let currentPage = parseInt(initialPage) || 1;
        let currentSort = initialSort || "number_asc";
        let currentSearchString = initialSearchTerm || "";
        let currentSearchType = initialSearchType || "Title";
        // totalPages will be set by API response
        searchForm.on("submit", function (e) {
            e.preventDefault(); // Prevent default form submission
            console.log("Form submit event prevented for searchFormChapter."); // Debug log

            // Get current values and call loadChapters
            currentSearchString = searchInput.val().trim();
            currentSearchType = searchTypeSelect.val();
            currentSort = sortOrderSelect.val() || "number_asc"; // Default if not selected
            loadChapters(1); // Reset to page 1 and load
        });

        // Click handler for the "Apply" button
        applySearchButton.on('click', function () {
            console.log("Apply search button clicked."); // Debug log
            // Explicitly trigger the form's submit event, which will be caught by the handler above.
            // This centralizes the logic.
            searchForm.submit();
        });
        // Function to build pagination (you can reuse your existing buildPagination if it's global and suitable)
        function buildPaginationControls(containerSelector, cp, tp, callback) {
            const container = $(containerSelector);
            container.empty();
            if (tp <= 1) return;

            let ul = $('<ul class="pagination justify-content-center">');

            // Previous button
            ul.append(`<li class="page-item ${cp === 1 ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${cp - 1}">«</a></li>`);

            // Page info
            ul.append(`<li class="page-item"><span class="page-link bg-transparent text-white border-secondary" style="cursor: default;">Page ${cp} of ${tp}</span></li>`);

            // Go to page button
            ul.append(`<li class="page-item"><a class="page-link" href="#" data-role="go-to-page" data-totalpages="${tp}" data-currentpage="${cp}">Go to Page</a></li>`);

            // Next button
            ul.append(`<li class="page-item ${cp >= tp ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${cp + 1}">»</a></li>`);

            container.append(ul);

            container.find('a.page-link[data-page]').on('click', function (e) {
                e.preventDefault();
                if ($(this).parent().hasClass('disabled')) return;
                const pageToLoad = parseInt($(this).data('page'));
                if (pageToLoad && pageToLoad > 0 && pageToLoad <= tp) { // Added boundary checks
                    callback(pageToLoad);
                }
            });

            container.find('a.page-link[data-role="go-to-page"]').on('click', function (e) {
                e.preventDefault();
                const totalPgsFromData = parseInt($(this).data('totalpages')); // Correctly read from data attribute
                const currentPgFromData = parseInt($(this).data('currentpage')); // Correctly read from data attribute

                // Use these locally scoped constants derived from data attributes
                const targetPage = prompt(`Enter page number (1-${totalPgsFromData}):`, currentPgFromData);

                if (targetPage && !isNaN(targetPage)) {
                    const pageNum = parseInt(targetPage);
                    if (pageNum >= 1 && pageNum <= totalPgsFromData) { // Validate against totalPgsFromData
                        callback(pageNum);
                    } else {
                        alert(`Page number must be between 1 and ${totalPgsFromData}.`);
                    }
                }
            });
        }

        function updateSortIndicators() {
            $('.sort-icon').html(""); // Clear all icons
            const sortColumn = currentSort.split('_')[0]; // e.g., "number" from "number_asc"
            const sortDir = currentSort.endsWith('_asc') ? '↑' : '↓';
            $(`#${sortColumn}SortIcon`).html(sortDir);
        }
        function loadChapters(pageToLoad = currentPage) {
            currentPage = pageToLoad; // Update the outer scope currentPage
            loadingIndicator.show();
            tableBody.html('<tr><td colspan="4" class="text-center"><div class="spinner-border spinner-border-sm text-light" role="status"></div> Loading...</td></tr>');
            $('#statusMessageContainer').hide();

            ChapterApiClient.getChapters(novelId, currentPage, currentSearchString, currentSort, currentSearchType)
                .then(apiResponse => { // Changed variable name to apiResponse for clarity
                    console.log("API Response for GetChapters:", apiResponse);
                    if (apiResponse && apiResponse.success) {
                        tableBody.empty();

                        // Use apiResponse directly for values
                        totalChaptersSpan.text(apiResponse.totalItems);
                        if (novelTitleHeader.length && apiResponse.novelInfo) {
                            novelTitleHeader.text(apiResponse.novelInfo.title + " - Chapters");
                        }

                        if (apiResponse.items && apiResponse.items.length > 0) {
                            apiResponse.items.forEach(chapter => {
                                const releaseDate = chapter.releaseDate ? new Date(chapter.releaseDate).toLocaleDateString('en-CA') : 'N/A';
                                tableBody.append(`
                            <tr>
                                <td>${chapter.chapterNumber}</td>
                                <td>${chapter.title}</td>
                                <td>${releaseDate}</td>
                                <td>
                                    <button type="button" class="btn btn-sm btn-warning edit-chapter-btn" data-chapter-id="${chapter.id}">Edit</button>
                                    <button type="button" class="btn btn-sm btn-danger delete-chapter-btn" data-chapter-id="${chapter.id}">Delete</button>
                                </td>
                            </tr>
                        `);
                            });
                        } else {
                            tableBody.append('<tr><td colspan="4" class="text-center">No chapters found for the current filters.</td></tr>');
                        }

                        // Explicitly check if apiResponse.totalPages is defined before using it
                        if (typeof apiResponse.totalPages === 'undefined') {
                            console.error("apiResponse.totalPages is UNDEFINED! Full API Response:", apiResponse);
                            // Handle this case, perhaps by not showing pagination or showing an error
                            $('#paginationNavChaptersTop').empty(); // Clear any old pagination
                            $('#paginationNavChaptersBottom').empty();
                        } else {
                            // Pass apiResponse.totalPages directly
                            buildPaginationControls('#paginationNavChaptersTop', apiResponse.currentPage, apiResponse.totalPages, loadChapters);
                            buildPaginationControls('#paginationNavChaptersBottom', apiResponse.currentPage, apiResponse.totalPages, loadChapters);
                        }

                        updateSortIndicators();

                        // URL update logic
                        const url = new URL(window.location.pathname, window.location.origin);
                        url.searchParams.set("novelId", novelId);
                        url.searchParams.set("page", apiResponse.currentPage); // Use apiResponse
                        if (currentSort) url.searchParams.set("sortOrder", currentSort); else url.searchParams.delete("sortOrder");
                        if (currentSearchString) url.searchParams.set("searchString", currentSearchString); else url.searchParams.delete("searchString");
                        if (currentSearchType) url.searchParams.set("searchType", currentSearchType); else url.searchParams.delete("searchType");

                        const returnUrlFromViewBag = $('#backToNovelsLink').attr('href');
                        if (returnUrlFromViewBag && returnUrlFromViewBag !== '#' && returnUrlFromViewBag.includes('NovelManagement')) {
                            try { // Add try-catch for URL parsing
                                if (new URL(returnUrlFromViewBag, window.location.origin).pathname.toLowerCase().includes('/admin/novelmanagement')) {
                                    url.searchParams.set("returnUrl", returnUrlFromViewBag);
                                }
                            } catch (e) { console.warn("Could not parse returnUrlFromViewBag for URL update:", e); }
                        }
                        window.history.replaceState({}, '', url.toString());

                    } else {
                        const message = apiResponse ? apiResponse.message : 'Received unsuccessful or invalid response structure.';
                        displayStatusMessage('statusMessageContainer', message || 'Failed to load chapters data.', false);
                        tableBody.html('<tr><td colspan="4" class="text-center text-danger">Error parsing chapter data.</td></tr>');
                    }
                })
                .catch(error => {
                    console.error("Error in loadChapters API call (catch block):", error);
                    displayStatusMessage('statusMessageContainer', `Failed to load chapters: ${error.message || 'Unknown error'}`, false);
                    tableBody.html('<tr><td colspan="4" class="text-center text-danger">Error loading chapters.</td></tr>');
                })
                .finally(() => {
                    loadingIndicator.hide();
                });
        }

        // Sorting handlers
        $('thead th a.sort-link').on('click', function (e) {
            e.preventDefault();
            const sortColumn = $(this).data('sort-column');
            let newSort;
            if (currentSort.startsWith(sortColumn)) {
                newSort = currentSort.endsWith('_asc') ? `${sortColumn}_desc` : `${sortColumn}_asc`;
            } else {
                newSort = `${sortColumn}_asc`; // Default to ascending for new column
            }
            currentSort = newSort;
            loadChapters(1); // Reset to page 1 when sort order changes
        });

        $('#applySearchChapter').on('click', function () { // Use corrected ID
            currentSearchString = searchInput.val().trim();
            currentSearchType = searchTypeSelect.val();
            currentSort = sortOrderSelect.val(); // Use value from sort dropdown
            loadChapters(1);
        });

        $('#clearSearchChapter').on('click', function () {
            searchInput.val('');
            searchTypeSelect.val('Title');
            sortOrderSelect.val('number_asc');
            currentSearchString = "";
            currentSearchType = "Title";
            currentSort = "number_asc";
            updateInputTypeForDateSearch();
            loadChapters(1);
        });

        $('#createChapterLink').on('click', function () { // Use corrected ID
            const returnPageForCreate = currentPage; // Use the current page of the index
            window.location.href = `/Admin/Chapter/Create?novelId=${novelId}&returnPage=${returnPageForCreate}`;
        });
        tableBody.on('click', '.edit-chapter-btn', function () {
            const chapterId = $(this).data('chapter-id');
            window.location.href = `/Admin/Chapter/Edit?id=${chapterId}`; // CORRECTED
        });

        tableBody.on('click', '.delete-chapter-btn', function () {
            const chapterId = $(this).data('chapter-id');
            window.location.href = `/Admin/Chapter/Delete?id=${chapterId}`; // CORRECTED
        });

        function updateInputTypeForDateSearch() {
            const isDateSearch = ['ReleaseDateExact', 'ReleaseDateAfter', 'ReleaseDateBefore']
                .includes(searchTypeSelect.val()); // Use corrected ID
            searchInput.attr('type', isDateSearch ? 'date' : 'text');
            searchInput.attr('placeholder', isDateSearch ? '' : 'Search by title...');
            if (!isDateSearch) { // Clear value if switching away from date to prevent format issues
                // Only clear if the current value might be a date string that's invalid for text
                // Or, be more aggressive and always clear: searchInput.val('');
            }
        }
        updateInputTypeForDateSearch(); // Initial call
        searchTypeSelect.on('change', updateInputTypeForDateSearch); // Use corrected ID

        // Initial Load
        searchInput.val(currentSearchString);
        searchTypeSelect.val(currentSearchType);
        sortOrderSelect.val(currentSort);
        loadChapters(currentPage);
    };

    // --- Create Page ---
    window.initChapterCreatePage = function (novelIdFromViewBag, returnPgFromViewBag) {
        const form = $('#createChapterForm');
        const novelIdField = $('#novelIdHiddenCreate');
        const chapterNumberField = $('#chapterNumberCreate');
        const titleField = $('#titleCreate');
        const contentField = $('#contentCreate');
        const releaseDateField = $('#releaseDateCreate');
        const statusContainer = $('#statusMessageContainerCreate');
        const nextChapterNumberDisplay = $('#nextChapterNumberDisplayCreate');
        const novelTitleDisplay = $('#novelTitleDisplayCreate');
        const returnPageField = $('#returnPageHiddenCreate');
        const chapterNumberErrorSpan = $('#chapterNumberCreateError');

        let suggestedNextChapterNumber = 1; // Default, will be updated by API

        novelIdField.val(novelIdFromViewBag);
        returnPageField.val(returnPgFromViewBag);

        ChapterApiClient.getCreateInfo(novelIdFromViewBag)
            .then(response => {
                if (response.success) {
                    novelTitleDisplay.text(response.novelTitle || 'Unknown Novel');
                    suggestedNextChapterNumber = parseInt(response.nextChapterNumber);
                    nextChapterNumberDisplay.text(suggestedNextChapterNumber); // Still display the suggestion
                    chapterNumberField.val(suggestedNextChapterNumber); // Default the input to this
                    chapterNumberErrorSpan.text('');
                } else {
                    displayStatusMessage('statusMessageContainerCreate', response.message || 'Failed to load novel info.', false);
                }
            })
            .catch(error => {
                console.error("Error fetching create info:", error);
                displayStatusMessage('statusMessageContainerCreate', 'Error fetching initial data: ' + error.message, false);
            });

        if (!releaseDateField.val()) {
            const today = new Date();
            releaseDateField.val(today.toISOString().split('T')[0]);
        }

        // Remove the real-time input validation that prevents lower numbers.
        // The server will handle duplicate checks.
        // We can still keep basic "must be positive" client-side check if desired.
        chapterNumberField.on("input", function () {
            const currentVal = parseInt($(this).val());
            if (isNaN(currentVal) || currentVal <= 0) {
                chapterNumberErrorSpan.text("Chapter number must be a positive number.").show();
            } else {
                chapterNumberErrorSpan.text("").hide(); // Clear error
            }
        });

        form.on('submit', function (e) {
            e.preventDefault();
            clearFieldErrors(); // Clears specific field errors and .input-validation-error class
            statusContainer.hide().empty(); // Clear general status messages
            let isValid = true;

            // ... (your client-side validation logic - this should already be working) ...
            // if (!isValid) {
            //     $('#submitCreateChapterBtn').prop('disabled', false).html('<i class="fas fa-plus"></i> Create Chapter');
            //     return;
            // }

            const chapterData = {
                novelId: parseInt(novelIdField.val()),
                chapterNumber: parseInt(chapterNumberField.val()),
                title: titleField.val().trim(),
                content: contentField.val().trim(),
                releaseDate: releaseDateField.val() || new Date().toISOString().split('T')[0]
            };

            // Re-run client-side validation for good measure, or ensure it was run and isValid is set
            // For brevity, assuming client-side validation already ran and set 'isValid'
            if (!isValid) { // This 'isValid' would be set by your earlier client-side checks
                $('#submitCreateChapterBtn').prop('disabled', false).html('<i class="fas fa-plus"></i> Create Chapter');
                return;
            }


            const submitButton = $(this).find('button[type="submit"]');
            submitButton.prop('disabled', true).html('<span class="spinner-border spinner-border-sm"></span> Creating...');

            // Using ChapterApiClient (which uses fetch and returns a Promise)
            ChapterApiClient.createChapter(chapterData)
                .then(function (responseFromServer) { // Native Promise .then()
                    if (responseFromServer.success) {
                        const returnPgVal = parseInt(returnPageField.val()) || 1;
                        window.location.href = `/Admin/Chapter/Index?novelId=${chapterData.novelId}&page=${returnPgVal}&status=created`;
                    } else {
                        // Server responded with success:false, meaning logical error (e.g., validation)
                        if (responseFromServer.errors) {
                            displayFieldErrors(responseFromServer.errors, "Create");
                            // Optionally, still show a general message in the main status container
                            displayStatusMessage('statusMessageContainerCreate', responseFromServer.message || 'Please correct the errors below.', false);
                        } else {
                            displayStatusMessage('statusMessageContainerCreate', responseFromServer.message || 'Failed to create chapter.', false);
                        }
                    }
                })
                .catch(function (error) { // Native Promise .catch() - 'error' is the Error object thrown by ChapterApiClient
                    console.error("Error creating chapter (AJAX catch):", error);
                    let displayedSpecificError = false;

                    if (error.message && error.message.includes("HTTP error!")) {
                        // This means ChapterApiClient successfully got a non-ok response from the server
                        // and the original server JSON response is embedded in error.message
                        try {
                            // Extract JSON string from: "HTTP error! Status: 400, Message: {...JSON...}"
                            const jsonErrorString = error.message.substring(error.message.indexOf('{'));
                            if (jsonErrorString) {
                                const errorDetail = JSON.parse(jsonErrorString);
                                if (errorDetail.errors) {
                                    displayFieldErrors(errorDetail.errors, "Create");
                                    // We want the specific field error (e.g., "Chapter number 62 already exists...")
                                    // to be the primary message if possible.
                                    // displayFieldErrors should populate the specific span.
                                    // We can also put a summary in the general status container.
                                    let summaryMessage = "Please correct the validation errors shown.";
                                    if (errorDetail.errors.ChapterNumber && errorDetail.errors.ChapterNumber.length > 0) {
                                        // If there's a specific chapter number error, use that as the main message too
                                        summaryMessage = errorDetail.errors.ChapterNumber[0];
                                    }
                                    displayStatusMessage('statusMessageContainerCreate', summaryMessage, false);
                                    displayedSpecificError = true;
                                } else if (errorDetail.message) {
                                    displayStatusMessage('statusMessageContainerCreate', errorDetail.message, false);
                                    displayedSpecificError = true;
                                } else if (errorDetail.title) { // For generic ProblemDetails
                                    displayStatusMessage('statusMessageContainerCreate', errorDetail.title, false);
                                    displayedSpecificError = true;
                                }
                            }
                        } catch (e) {
                            console.error("Failed to parse JSON from error.message:", e, error.message);
                            // Fallback to displaying the raw error.message if JSON parsing fails
                            displayStatusMessage('statusMessageContainerCreate', error.message || "An error occurred parsing the server response.", false);
                            displayedSpecificError = true; // Count it as displayed to avoid generic fallback
                        }
                    }

                    if (!displayedSpecificError) {
                        // Fallback for network errors or other issues where error.message is not the structured HTTP error
                        displayStatusMessage('statusMessageContainerCreate', error.message || 'Failed to create chapter. Please check your connection and try again.', false);
                    }
                })
                .finally(function () {
                    submitButton.prop('disabled', false).html('<i class="fas fa-plus"></i> Create Chapter');
                });
        });

        const cancelBtn = $('#cancelCreateChapterBtn');
        const novelIdForCancel = parseInt(novelIdField.val());
        const returnPageForCancel = parseInt(returnPageField.val()) || 1;
        if (novelIdForCancel > 0) {
            cancelBtn.attr('href', `/Admin/Chapter/Index?novelId=${novelIdForCancel}&page=${returnPageForCancel}`);
        } else {
            cancelBtn.attr('href', `/Admin/NovelManagement/Index`);
        }
    };
    function displayFieldErrors(errors, pageType) { // Renamed formType to pageType for clarity
        clearFieldErrors();
        console.log("displayFieldErrors called with pageType:", pageType, "and errors:", errors);

        for (const fieldNameInError in errors) {
            if (errors.hasOwnProperty(fieldNameInError)) {
                let baseIdPart = fieldNameInError.charAt(0).toLowerCase() + fieldNameInError.slice(1);

                const inputFieldId = `${baseIdPart}${pageType}`; // e.g. chapterNumberCreate
                const errorSpanId = `${baseIdPart}${pageType}Error`; // e.g. chapterNumberCreateError

                const fieldInput = $(`#${inputFieldId}`);
                const fieldErrorSpan = $(`#${errorSpanId}`);
                const errorMessages = errors[fieldNameInError];

                console.log(`Trying to find error span: #${errorSpanId}, input: #${inputFieldId}`);

                if (fieldErrorSpan.length) {
                    fieldErrorSpan.text(errorMessages.join(' ')).show(); // This will show "Chapter number 62 already exists..."
                } else {
                    console.warn(`No error span found with expected ID: #${errorSpanId}.`);
                    // Fallback if specific span not found
                    displayStatusMessage('statusMessageContainer' + (pageType || ''), `${fieldNameInError}: ${errorMessages.join(' ')}`, false);
                }

                if (fieldInput.length && fieldInput.is('input, textarea, select')) {
                    fieldInput.addClass('input-validation-error');
                } else if (fieldNameInError.toLowerCase().includes("selectedgenres")) {
                    // More robust check for SelectedGenres, case-insensitive
                    $(`#SelectedGenres${pageType}`).next('.select2-container').addClass('input-validation-error');
                } else {
                    console.warn(`No input field found for field '${fieldNameInError}' with expected ID: #${inputFieldId}`);
                }
            }
        }
    }
    // --- Edit Page ---
    window.initChapterEditPage = function (chapterId, initialCurrentPage) {
        const form = $('#editChapterForm');
        const chapterIdField = $('#idHiddenEdit'); // Corrected ID from your view
        const novelIdField = $('#novelIdHiddenEdit'); // Corrected ID from your view
        const chapterNumberField = $('#chapterNumberEdit'); // Corrected ID
        const titleField = $('#titleEdit');           // Corrected ID
        const contentField = $('#contentEdit');          // Corrected ID
        const releaseDateField = $('#releaseDateEdit');      // Corrected ID
        const novelTitleHeader = $('#novelTitleHeaderEdit');
        const chapterTitleHeader = $('#chapterTitleHeaderEdit'); // Added for chapter title
        const statusContainer = $('#statusMessageContainerEdit'); // Corrected ID
        const currentPageField = $('#currentPageHiddenEdit'); // Corrected ID
        const loadingIndicator = $('#loadingIndicatorEditChapter'); // Corrected ID
        const formContainer = $('#editChapterFormContainer'); // Corrected ID

        currentPageField.val(initialCurrentPage);
        loadingIndicator.show();
        formContainer.hide();

        // Load chapter data
        ChapterApiClient.getChapter(chapterId)
            .then(function (response) { // Use .then for success
                if (response.success && response.chapter) {
                    const ch = response.chapter;
                    chapterIdField.val(ch.id);
                    novelIdField.val(ch.novelId);
                    if (novelTitleHeader.length) novelTitleHeader.text(ch.novelTitle || 'Novel');
                    if (chapterTitleHeader.length) chapterTitleHeader.text(ch.title || 'Chapter'); // Populate chapter title
                    chapterNumberField.val(ch.chapterNumber);
                    titleField.val(ch.title);
                    contentField.val(ch.content);
                    releaseDateField.val(ch.releaseDate ? new Date(ch.releaseDate).toISOString().split('T')[0] : '');

                    // Set href for cancel button
                    const cancelBtn = $('#cancelEditChapterBtn');
                    if (ch.novelId > 0) {
                        cancelBtn.attr('href', `/Admin/Chapter/Index?novelId=${ch.novelId}&page=${initialCurrentPage}`);
                    } else {
                        cancelBtn.attr('href', `/Admin/NovelManagement/Index`); // Fallback if novelId somehow missing
                    }
                    formContainer.show();
                } else {
                    displayStatusMessage('statusMessageContainerEdit', response.message || 'Failed to load chapter details.', false);
                }
            })
            .catch(function (error) { // Use .catch for failure
                console.error("Error loading chapter for edit:", error);
                displayStatusMessage('statusMessageContainerEdit', `Failed to load chapter: ${error.message || 'Unknown error'}`, false);
            })
            .finally(function () { // Use .finally
                loadingIndicator.hide();
            });

        form.on('submit', function (e) {
            e.preventDefault();
            clearFieldErrors();
            statusContainer.hide().empty(); // Use correct status container ID
            let isValid = true;

            const chapterData = {
                id: parseInt(chapterIdField.val()),
                novelId: parseInt(novelIdField.val()),
                chapterNumber: parseInt(chapterNumberField.val()),
                title: titleField.val().trim(),
                content: contentField.val().trim(),
                releaseDate: releaseDateField.val()
            };

            // Basic Client-side validation (ensure IDs match your form)
            if (isNaN(chapterData.chapterNumber) || chapterData.chapterNumber <= 0) {
                $('#chapterNumberEditError').text('Chapter number must be a positive number.').show();
                chapterNumberField.addClass('input-validation-error');
                isValid = false;
            }
            if (!chapterData.title) {
                $('#titleEditError').text('Title is required.').show();
                titleField.addClass('input-validation-error');
                isValid = false;
            }
            if (!chapterData.content) {
                $('#contentEditError').text('Content is required.').show();
                contentField.addClass('input-validation-error');
                isValid = false;
            }
            if (!chapterData.releaseDate) {
                $('#releaseDateEditError').text('Release date is required.').show();
                releaseDateField.addClass('input-validation-error');
                isValid = false;
            }

            if (!isValid) return;

            const submitButton = $(this).find('button[type="submit"]');
            submitButton.prop('disabled', true).html('<span class="spinner-border spinner-border-sm"></span> Saving...');

            // Use ChapterApiClient for AJAX, ensuring it sends CSRF
            ChapterApiClient.updateChapter(chapterData.id, chapterData)
                .then(function (response) {
                    if (response.success) {
                        displayStatusMessage('statusMessageContainerEdit', response.message || 'Chapter updated successfully!', true);
                        // Optionally update fields if API returns new data or just show success
                        // setTimeout(() => { // Optional redirect
                        //    const returnPage = currentPageField.val();
                        //    window.location.href = `/Admin/Chapter/Index?novelId=${chapterData.novelId}&page=${returnPage}`;
                        // }, 1500);
                    } else {
                        if (response.errors) { displayFieldErrors(response.errors); } // Assumes displayFieldErrors is globally available
                        displayStatusMessage('statusMessageContainerEdit', response.message || 'Failed to update chapter.', false);
                    }
                })
                .catch(function (error) {
                    console.error("Error updating chapter (catch):", error);
                    let fieldErrorsProcessed = false;

                    if (error.message && error.message.includes("HTTP error! Status: 400")) {
                        try {
                            const jsonErrorString = error.message.substring(error.message.indexOf('{'));
                            const errorDetail = JSON.parse(jsonErrorString);

                            if (errorDetail.errors) {
                                displayFieldErrors(errorDetail.errors, "Edit"); // Or "Create" for create page
                                displayStatusMessage('statusMessageContainerEdit', 'Please correct the validation errors shown below.', false);
                                fieldErrorsProcessed = true;
                            } else if (errorDetail.message) {
                                displayStatusMessage('statusMessageContainerEdit', errorDetail.message, false);
                            } else if (errorDetail.title) {
                                displayStatusMessage('statusMessageContainerEdit', errorDetail.title, false);
                            } else {
                                displayStatusMessage('statusMessageContainerEdit', 'An unknown validation error occurred.', false);
                            }
                        } catch (e) {
                            console.error("Failed to parse JSON from error message:", e, error.message);
                            displayStatusMessage('statusMessageContainerEdit', 'An error occurred parsing the server response.', false);
                        }
                    } else if (error.message) {
                        displayStatusMessage('statusMessageContainerEdit', error.message, false);
                    }

                    if (!fieldErrorsProcessed && !(error.message && error.message.includes("HTTP error! Status: 400"))) {
                        // Show generic message only if it wasn't a 400 with field errors or a specific message from a 400
                        displayStatusMessage('statusMessageContainerEdit', 'An unexpected error occurred. Please try again.', false);
                    }
                })
                .finally(function () {
                    submitButton.prop('disabled', false).html('<i class="fas fa-save"></i> Save Changes');
                });
        });
    };
    // --- Delete Page ---
    window.initChapterDeletePage = function (chapterId, indexCurrentPage) {
        const confirmDeleteBtn = $('#confirmDeleteChapterBtn');
        const cancelBtn = $('#cancelDeleteChapterBtn');
        const chapterTitleSpan = $('#chapterTitleToDeleteConfirm');
        const novelTitleSpan = $('#novelTitleForDeleteConfirm');
        const chapterNumberSpan = $('#chapterNumberToDeleteConfirm');
        const releaseDateSpan = $('#releaseDateToDeleteConfirm');
        const statusContainer = $('#statusMessageContainerDelete'); // Correct ID
        const loadingIndicator = $('#loadingIndicatorDeleteChapter');
        const confirmationContent = $('#deleteChapterConfirmationContent');

        confirmDeleteBtn.prop('disabled', true);
        loadingIndicator.show();
        confirmationContent.hide();

        ChapterApiClient.getChapter(chapterId)
            .then(function (response) { // Use .then
                loadingIndicator.hide();
                if (response.success && response.chapter) {
                    const ch = response.chapter;
                    chapterTitleSpan.text(ch.title);
                    novelTitleSpan.text(ch.novelTitle || 'Unknown Novel');
                    chapterNumberSpan.text(ch.chapterNumber);
                    releaseDateSpan.text(ch.releaseDate ? new Date(ch.releaseDate).toLocaleDateString('en-CA') : 'N/A');

                    confirmDeleteBtn.data('novel-id', ch.novelId);
                    if (ch.novelId > 0) { // Ensure novelId is valid before setting href
                        cancelBtn.attr('href', `/Admin/Chapter/Index?novelId=${ch.novelId}&page=${indexCurrentPage}`);
                    } else {
                        cancelBtn.attr('href', `/Admin/NovelManagement/Index`); // Fallback
                    }

                    confirmationContent.show();
                    confirmDeleteBtn.prop('disabled', false);
                } else {
                    displayStatusMessage('statusMessageContainerDelete', response.message || 'Could not load chapter details for deletion.', false);
                }
            })
            .catch(function (error) { // Use .catch
                loadingIndicator.hide();
                displayStatusMessage('statusMessageContainerDelete', `Error loading chapter details: ${error.message || 'Unknown error'}`, false);
            });
        // .finally() is not strictly needed here as loadingIndicator is handled in then/catch

        confirmDeleteBtn.on('click', function () {
            $(this).prop('disabled', true).html('<span class="spinner-border spinner-border-sm"></span> Deleting...');
            statusContainer.hide().empty(); // Use correct ID

            const cId = chapterId;
            const nId = $(this).data("novel-id");
            const cPage = indexCurrentPage;

            ChapterApiClient.deleteChapter(cId)
                .then(function (response) {
                    if (response.success) {
                        window.location.href = `/Admin/Chapter/Index?novelId=${nId}&page=${cPage}`;
                    } else {
                        displayStatusMessage('statusMessageContainerDelete', response.message || 'Failed to delete chapter.', false);
                        confirmDeleteBtn.prop('disabled', false).html('<i class="fas fa-trash-alt me-1"></i> Confirm Delete');
                    }
                })
                .catch(function (error) {
                    console.error("Error deleting chapter (catch):", error);
                    displayStatusMessage('statusMessageContainerDelete', `Failed to delete chapter: ${error.message || 'Unknown error'}`, false);
                    confirmDeleteBtn.prop('disabled', false).html('<i class="fas fa-trash-alt me-1"></i> Confirm Delete');
                });
        });
    };
})(jQuery);