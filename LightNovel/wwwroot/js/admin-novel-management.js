(function ($) {
    'use strict';

    // Configure jQuery AJAX to serialize arrays traditionally for ASP.NET Core model binding
    if (typeof jQuery !== 'undefined') {
        jQuery.ajaxSettings.traditional = true;
    }

    const csrfToken = $('meta[name="csrf-token"]').attr('content');
    console.log('Novel Management CSRF Token:', csrfToken);

    function getApiUrl(action, id = '') {
        const base = '/api/admin/NovelManagementAPI';
        if (id) {
            return `${base}/${action}/${id}`;
        } else {
            return `${base}/${action}`;
        }
    }
    // Reusing displayErrors, displayGenericError, showLoading from admin-account-management.js
    // Ensure these are globally available or copy them here if this is a standalone include.
    // For this example, I'll assume they are available from a shared script or admin-account-management.js is loaded first.
    // If not, you'd copy these helper functions here.

    function displayErrors(errorContainerId, errorData) { /* ... same as before ... */ }
    function displayGenericError(containerId, message) { /* ... same as before ... */ }
    function showLoading(indicatorId, show = true) { /* ... same as before ... */ }
    function buildPagination(containerId, currentPage, totalPages, callback, queryParams = {}) {
        const container = $(`#${containerId}`);
        container.empty();
        if (totalPages <= 1) return;

        let ul = $('<ul class="pagination justify-content-center">'); // Added justify-content-center

        // Simplified: Previous and Next buttons, plus page input
        ul.append(`<li class="page-item ${currentPage === 1 ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${currentPage - 1}">« Prev</a></li>`);

        ul.append(`<li class="page-item"><span class="page-link bg-transparent text-white border-secondary">Page ${currentPage} of ${totalPages}</span></li>`);

        ul.append(`<li class="page-item"><a class="page-link" href="#" data-role="go-to-page">Go to</a></li>`);

        ul.append(`<li class="page-item ${currentPage >= totalPages ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${currentPage + 1}">Next »</a></li>`);

        container.append(ul);

        container.find('a.page-link[data-page]').on('click', function (e) {
            e.preventDefault();
            if ($(this).parent().hasClass('disabled')) return;
            const page = parseInt($(this).data('page'));
            if (page) callback(page, queryParams); // Pass current queryParams
        });
        container.find('a.page-link[data-role="go-to-page"]').on('click', function (e) {
            e.preventDefault();
            const targetPage = prompt(`Enter page number (1-${totalPages}):`, currentPage);
            if (targetPage && !isNaN(targetPage) && targetPage >= 1 && targetPage <= totalPages) {
                callback(parseInt(targetPage), queryParams);
            }
        });
    }


    // --- Index Page ---
    window.initNovelIndexPage = function () {
        const tableBody = $('#novelTableBody');
        const filterForm = $('#novelFilterForm'); // Assuming your form gets an ID
        const paginationNav = $('#paginationNav');
        const totalNovelsSpan = $('#totalNovelsCount');
        const allGenresContainer = $('#allGenresFilterContainer');

        let currentQueryParams = { // Store current filter state
            searchString: '', searchType: '', sortOrder: '', page: 1, genres: []
        };

        function loadNovels() {
            showLoading('loadingIndicatorNovels', true); // Add a loading indicator element if you want
            $('#errorDisplayNovels').hide(); // Add an error display element
            tableBody.empty();

            $.get(getApiUrl('GetNovels'), currentQueryParams)
                .done(function (data) {
                    totalNovelsSpan.text(data.totalItems || 0);
                    if (data.novels && data.novels.length) {
                        data.novels.forEach(novel => {
                            let genresHtml = '';
                            if (novel.genres && novel.genres.length) {
                                genresHtml = novel.genres.map(g => `<span class="badge bg-secondary me-1">${g}</span>`).join('');
                            }
                            tableBody.append(`
                                <tr>
                                    <td><img src="${novel.coverImage || '/images/default-cover.jpg'}" alt="${novel.title}" style="width:60px; height:80px; object-fit:cover;" /></td>
                                    <td>${novel.title}</td>
                                    <td>${novel.authorName}</td>
                                    <td>${novel.chapterCount}</td>
                                    <td><div class="genre-container">${genresHtml}</div></td>
                                    <td>${new Date(novel.releaseDate).toLocaleDateString()}</td>
                                    <td>${novel.views}</td>
                                    <td>${novel.averageRating.toFixed(1)}</td>
                                    <td>
                                        <div class="d-flex flex-wrap gap-1">
                                            <a href="/Admin/NovelManagement/Edit/${novel.id}" class="btn btn-sm btn-warning">Edit</a>
                                            <a href="/Admin/NovelManagement/Delete/${novel.id}" class="btn btn-sm btn-danger">Del</a>
                                            <a href="/Admin/Chapter/Index?novelId=${novel.id}" class="btn btn-sm btn-info">Chaps</a>
                                        </div>
                                    </td>
                                </tr>`);
                        });
                    } else {
                        tableBody.append('<tr><td colspan="9" class="text-center">No novels found.</td></tr>');
                    }
                    // Update filter controls with current values from API response
                    $('#searchInput').val(data.currentFilter || '');
                    $('select[name="searchType"]').val(data.currentSearchType || 'Title');
                    $('select[name="sortOrder"]').val(data.currentSort || 'title_asc');

                    // Populate genre filters if not already done, and check selected
                    if (allGenresContainer.children().length === 0 && data.allGenres) {
                        data.allGenres.forEach(genre => {
                            const isChecked = data.selectedGenres.includes(genre.id) ? 'checked' : '';
                            allGenresContainer.append(`
                                <input type="checkbox" class="btn-check" name="genres" id="genre-${genre.id}" value="${genre.id}" ${isChecked}>
                                <label class="btn btn-outline-light genre-btn" for="genre-${genre.id}">${genre.name}</label>
                            `);
                        });
                    } else { // Just update checks
                        allGenresContainer.find('input[name="genres"]').each(function () {
                            $(this).prop('checked', data.selectedGenres.includes(parseInt($(this).val())));
                        });
                    }


                    buildPagination('paginationNav', data.currentPage, data.totalPages, function (page) {
                        currentQueryParams.page = page;
                        loadNovels();
                    }, currentQueryParams); // Pass currentQueryParams for context if needed by buildPagination's own links

                    // Update search type input handler
                    const searchTypeSelect = document.querySelector('select[name="searchType"]');
                    const searchInputEl = document.getElementById('searchInput');
                    function updateInputType() {
                        const isDateSearch = ['ReleaseDateExact', 'ReleaseDateAfter', 'ReleaseDateBefore']
                            .includes(searchTypeSelect.value);
                        searchInputEl.type = isDateSearch ? 'date' : 'text';
                        searchInputEl.placeholder = isDateSearch ? '' : 'Search...';
                        if (isDateSearch && (currentQueryParams.searchString || '').includes('T')) {
                            try {
                                searchInputEl.value = new Date(currentQueryParams.searchString).toISOString().split('T')[0];
                            } catch (e) { /* ignore if not valid date */ }
                        } else {
                            searchInputEl.value = currentQueryParams.searchString || '';
                        }
                    }
                    if (searchTypeSelect && searchInputEl) {
                        updateInputType(); // Call once on load
                        searchTypeSelect.removeEventListener('change', updateInputType); // Prevent multiple listeners
                        searchTypeSelect.addEventListener('change', updateInputType);
                    }


                })
                .fail(function () { displayGenericError('errorDisplayNovels', 'Failed to load novels.'); })
                .always(function () { showLoading('loadingIndicatorNovels', false); });
        }

        filterForm.on('submit', function (e) {
            e.preventDefault();
            currentQueryParams.searchString = $('#searchInput').val();
            currentQueryParams.searchType = $('select[name="searchType"]').val();
            currentQueryParams.sortOrder = $('select[name="sortOrder"]').val();
            currentQueryParams.page = 1; // Reset to page 1 on new search/filter

            currentQueryParams.genres = [];
            allGenresContainer.find('input[name="genres"]:checked').each(function () {
                currentQueryParams.genres.push(parseInt($(this).val()));
            });
            loadNovels();
        });

        // Initial load - try to get params from URL or use defaults
        const urlParams = new URLSearchParams(window.location.search);
        currentQueryParams.page = parseInt(urlParams.get('page')) || 1;
        currentQueryParams.searchString = urlParams.get('searchString') || '';
        currentQueryParams.searchType = urlParams.get('searchType') || 'Title';
        currentQueryParams.sortOrder = urlParams.get('sortOrder') || 'title_asc';
        currentQueryParams.genres = urlParams.getAll('genres').map(Number);


        loadNovels();
    };

    // --- Create Page ---
    window.initNovelCreatePage = function () {
        const form = $('#createNovelForm');
        const genreSelect = $('#SelectedGenres'); // ID from your Create.cshtml
        const coverImageFileInput = $('#CoverImageFile');
        const createNovelButton = $('#createNovelButton');

        const coverImageFileErrorSpan = $('#coverImageFileError');
        const selectedGenresErrorSpan = $('#selectedGenresError');
        const generalErrorDisplay = $('#createNovelErrorDisplay');

        let allGenresData = [];

        // Init Select2 for genres
        genreSelect.select2({
            placeholder: "Select genres...",
            width: '100%',
            closeOnSelect: false,
            allowClear: true,
            theme: "bootstrap-5", // Ensure your Select2 Bootstrap 5 theme CSS is correctly loaded
            templateResult: function (data) {
                if (!data.id) { return data.text; }
                const $option = $(data.element);
                const isSelected = $option.is(':selected');
                const check = isSelected ? '<span style="color:#28a745; margin-left:8px">✓</span>' : '';
                return $('<span class="text-white">' + data.text + check + '</span>');
            },
            templateSelection: function (data) {
                return $('<span class="text-white">' + data.text + '</span>');
            }
        }).on('select2:select', function () {
            $(this).select2('close'); // This keeps the dropdown open after selection, which is good.
            $(this).select2('open');
        });

        // Fetch genres for the dropdown
        $.get(getApiUrl('GetAllGenres')) // Make sure getApiUrl('GetAllGenres') returns the correct URL
            .done(function (genres) {
                console.log("Genres fetched:", genres); // DEBUG: Check if genres are received
                allGenresData = genres;
                if (genres && Array.isArray(genres)) { // Ensure genres is an array
                    genres.forEach(genre => {
                        // Create new Option and append it
                        // The second argument to new Option is the value, first is text
                        var newOption = new Option(genre.name, genre.id, false, false);
                        genreSelect.append(newOption);
                    });
                    genreSelect.trigger('change'); // Notify Select2 that new options are added
                } else {
                    console.error("Received genres data is not an array or is empty:", genres);
                    displayGenericError('createNovelErrorDisplay', 'Failed to parse genre data.');
                }
            })
            .fail(function (jqXHR, textStatus, errorThrown) {
                console.error("Failed to load genres:", textStatus, errorThrown, jqXHR.responseText);
                displayGenericError('createNovelErrorDisplay', 'Failed to load genres. Status: ' + jqXHR.status);
            });

        function validateFormClientSide() {
            let isValid = true;
            const errorMessages = []; // Collect all client-side error messages

            // Clear previous specific errors and styling
            coverImageFileErrorSpan.text('').hide();
            selectedGenresErrorSpan.text('').hide();
            coverImageFileInput.removeClass('input-validation-error');
            // Ensure we target the Select2 container for styling
            genreSelect.next('.select2-container').removeClass('input-validation-error');
            // Also clear the general error display
            generalErrorDisplay.hide().empty();


            // Validate Cover Image
            const files = coverImageFileInput[0].files;
            if (!files || files.length === 0) {
                coverImageFileErrorSpan.text('Cover image is required.').show();
                coverImageFileInput.addClass('input-validation-error');
                errorMessages.push('Cover image is required.'); // Add to general list for summary
                isValid = false;
            }

            // Validate Genres
            const selectedGenreIds = genreSelect.val(); // Array of selected genre IDs (strings)
            if (!selectedGenreIds || selectedGenreIds.length === 0) {
                selectedGenresErrorSpan.text('At least one genre must be selected.').show();
                genreSelect.next('.select2-container').addClass('input-validation-error');
                errorMessages.push('At least one genre must be selected.');
                isValid = false;
            } else {
                // Check if "On-Going" or "Completed" is selected (only if some genres ARE selected)
                let hasStatusGenre = false;
                if (allGenresData && allGenresData.length > 0) { // Ensure allGenresData is loaded
                    const selectedGenreNames = selectedGenreIds.map(id => {
                        // Find genre by ID (make sure types are consistent for comparison, e.g., both numbers or both strings)
                        const genre = allGenresData.find(g => g.id.toString() === id.toString());
                        return genre ? genre.name : '';
                    });

                    if (selectedGenreNames.includes("On-Going") || selectedGenreNames.includes("Completed")) {
                        hasStatusGenre = true;
                    }

                    if (!hasStatusGenre) {
                        selectedGenresErrorSpan.text('Novel status (On-Going or Completed) must be selected as a genre.').show();
                        genreSelect.next('.select2-container').addClass('input-validation-error');
                        errorMessages.push('Novel status (On-Going or Completed) must be selected as a genre.');
                        isValid = false;
                    }
                } else if (isValid) {
                    // If allGenresData isn't loaded yet but other validations passed,
                    // it's hard to check status genre. This might indicate an earlier loading problem.
                    // For now, we'll assume allGenresData should be loaded.
                    // If it's critical and might not be loaded, you might defer this check or show a different message.
                }
            }

            // If there were any client-side errors, display them in the general error display as a summary
            // This is optional, as field-specific errors are already shown.
            // if (errorMessages.length > 0) {
            //    displayErrors('createNovelErrorDisplay', errorMessages.map(e => ({ description: e })));
            // }

            return isValid;
        }

        // The form submit handler remains largely the same:
        form.on('submit', function (e) {
            e.preventDefault();
            // generalErrorDisplay.hide().empty(); // Moved clearing into validateFormClientSide

            if (!validateFormClientSide()) { // Perform client-side validation
                createNovelButton.prop('disabled', false).html('<i class="fas fa-save"></i> Create'); // Re-enable button
                return; // Stop if client-side validation fails
            }


            const formData = new FormData(this);
            const selectedGenres = genreSelect.val();
            formData.delete('SelectedGenres');
            if (selectedGenres && selectedGenres.length > 0) {
                selectedGenres.forEach(genreId => formData.append('SelectedGenres[]', genreId)); // Ensure API binds to List<int>
            }
            // No need to append empty if validation already requires a selection

            createNovelButton.prop('disabled', true).html('<span class="spinner-border spinner-border-sm"></span> Creating...');

            $.ajax({
                url: getApiUrl('CreateNovel'), type: 'POST', data: formData,
                processData: false, contentType: false, headers: { 'RequestVerificationToken': csrfToken }
            })
                .done(function (response) {
                    if (response.success) {
                        window.location.href = '/Admin/NovelManagement/Index';
                    } else {
                        // Display server-side errors (these might be for things client-side can't check, or if client-validation was bypassed)
                        displayErrors('createNovelErrorDisplay', response.errors || [{ description: response.message || 'Creation failed.' }]);
                    }
                })
                .fail(function (jqXHR) {
                    if (jqXHR.responseJSON && jqXHR.responseJSON.errors) {
                        displayErrors('createNovelErrorDisplay', jqXHR.responseJSON);
                    } else if (jqXHR.responseJSON && jqXHR.responseJSON.title) {
                        displayGenericError('createNovelErrorDisplay', jqXHR.responseJSON.title);
                    } else {
                        displayGenericError('createNovelErrorDisplay', 'An unexpected error occurred.');
                    }
                })
                .always(function () {
                    createNovelButton.prop('disabled', false).html('<i class="fas fa-save"></i> Create');
                });
        });
    };
    // --- Edit Page ---
    window.initNovelEditPage = function (novelId) {
        const form = $('#editNovelForm');
        const genreSelect = $('#SelectedGenresEdit');
        const currentCoverImagePreview = $('#currentCoverImagePreview');
        const newCoverImagePreview = $('#newCoverImagePreview');
        const coverImageFileInput = $('#CoverImageFileEdit');
        const currentCoverImagePathHidden = $('#CurrentCoverImagePathHidden'); // For existing image path

        const coverImageFileErrorSpan = $('#CoverImageFileEdit').siblings('.text-danger'); // Find by relation
        const selectedGenresErrorSpan = $('#SelectedGenresEdit').siblings('.text-danger');
        const generalErrorDisplay = $('#editNovelErrorDisplay');
        const successDisplay = $('#editNovelSuccessDisplay');
        const editButton = $('#editNovelButton');

        let allGenresData = [];

        genreSelect.select2({
            placeholder: "Select genres...", width: '100%', closeOnSelect: false, allowClear: true,
            theme: "bootstrap-5",
            templateResult: function (data) { /* ... your template from Create ... */
                if (!data.id) { return data.text; }
                const $option = $(data.element);
                const isSelected = $option.is(':selected'); // Check if THIS option is selected
                const check = isSelected ? '<span style="color:#28a745; margin-left:8px">✓</span>' : '';
                return $('<span class="text-white">' + data.text + check + '</span>');
            },
            templateSelection: function (data) { return $('<span class="text-white">' + data.text + '</span>'); }
        }).on('select2:select', function () { $(this).select2('close').select2('open'); });

        // Load All Genres, then Novel Details
        editButton.prop('disabled', true).html('Loading Data...');
        $.get(getApiUrl('GetAllGenres')).done(function (genresFetched) {
            allGenresData = genresFetched;
            allGenresData.forEach(genre => genreSelect.append(new Option(genre.name, genre.id)));

            $.get(getApiUrl('GetNovelForEdit', novelId)).done(function (novel) {
                $('#Id').val(novel.id);
                $('#Title').val(novel.title);
                $('#AuthorName').val(novel.authorName);
                $('#Description').val(novel.description || '');
                if (novel.releaseDate) {
                    $('#ReleaseDate').val(new Date(novel.releaseDate).toISOString().split('T')[0]);
                }

                if (novel.currentCoverImage) {
                    currentCoverImagePreview.attr('src', novel.currentCoverImage).show();
                    newCoverImagePreview.hide();
                } else {
                    currentCoverImagePreview.hide();
                    newCoverImagePreview.attr('src', '/images/default-cover.jpg').show(); // Or just hide if no image
                }
                currentCoverImagePathHidden.val(novel.currentCoverImage || '');

                if (novel.selectedGenres && novel.selectedGenres.length > 0) {
                    genreSelect.val(novel.selectedGenres).trigger('change');
                }
                editButton.prop('disabled', false).html('<i class="fas fa-save"></i> Save Changes');
            }).fail(() => {
                displayGenericError('editNovelErrorDisplay', 'Failed to load novel details.');
                editButton.prop('disabled', false).html('<i class="fas fa-save"></i> Save Changes');
            });
        }).fail(() => {
            displayGenericError('editNovelErrorDisplay', 'Failed to load genres.');
            editButton.prop('disabled', false).html('<i class="fas fa-save"></i> Save Changes');
        });

        coverImageFileInput.on('change', function () {
            // Clear previous error for file input on change
            coverImageFileErrorSpan.text('').hide();
            $(this).removeClass('input-validation-error');

            if (this.files && this.files[0]) {
                const reader = new FileReader();
                reader.onload = function (e) {
                    currentCoverImagePreview.hide();
                    newCoverImagePreview.attr('src', e.target.result).show();
                }
                reader.readAsDataURL(this.files[0]);
            } else { // No file selected or selection cleared
                newCoverImagePreview.hide().attr('src', '#'); // Hide and reset new preview
                const existingImageSrc = currentCoverImagePathHidden.val();
                if (existingImageSrc) {
                    currentCoverImagePreview.attr('src', existingImageSrc).show();
                } else {
                    currentCoverImagePreview.attr('src', '/images/default-cover.jpg').show();
                }
            }
        });

        genreSelect.on('change', function () { // Clear genre error on change
            selectedGenresErrorSpan.text('').hide();
            $(this).next('.select2-container').removeClass('input-validation-error');
        });


        function validateEditFormClientSide() {
            let isValid = true;
            // Clear previous errors
            coverImageFileErrorSpan.text('').hide();
            selectedGenresErrorSpan.text('').hide();
            // Note: CoverImageFile is optional for edit, so no client-side "required" check here unless you want to enforce changing it.
            // The API will handle it if a new file is invalid.
            genreSelect.next('.select2-container').removeClass('input-validation-error');
            generalErrorDisplay.hide().empty();

            const selectedGenreIds = genreSelect.val();
            if (!selectedGenreIds || selectedGenreIds.length === 0) {
                selectedGenresErrorSpan.text('At least one genre must be selected.').show();
                genreSelect.next('.select2-container').addClass('input-validation-error');
                isValid = false;
            } else {
                if (allGenresData && allGenresData.length > 0) {
                    const selectedGenreNames = selectedGenreIds.map(id => {
                        const genre = allGenresData.find(g => g.id.toString() === id.toString());
                        return genre ? genre.name : '';
                    });
                    if (!selectedGenreNames.includes("On-Going") && !selectedGenreNames.includes("Completed")) {
                        selectedGenresErrorSpan.text('Novel status (On-Going or Completed) must be selected.').show();
                        genreSelect.next('.select2-container').addClass('input-validation-error');
                        isValid = false;
                    }
                }
            }
            return isValid;
        }


        form.on('submit', function (e) {
            e.preventDefault();
            successDisplay.hide().empty(); // Clear previous success messages

            if (!validateEditFormClientSide()) { // Perform client-side validation
                editButton.prop('disabled', false).html('<i class="fas fa-save"></i> Save Changes');
                return;
            }

            const formData = new FormData(this); // 'this' is the form element
            // SelectedGenres for FormData
            const selectedGenres = genreSelect.val();
            formData.delete('SelectedGenres'); // Remove if asp-for added it as single string
            if (selectedGenres && selectedGenres.length > 0) {
                selectedGenres.forEach(genreId => formData.append('SelectedGenres[]', genreId)); // Send as array
            } else {
                formData.append('SelectedGenres[]', ''); // Send empty array if needed for API to clear genres
            }

            // CurrentCoverImage path is already in FormData due to the hidden input named "CurrentCoverImage"

            editButton.prop('disabled', true).html('<span class="spinner-border spinner-border-sm"></span> Saving...');

            $.ajax({
                url: getApiUrl('EditNovel', novelId), type: 'PUT', data: formData,
                processData: false, contentType: false, headers: { 'RequestVerificationToken': csrfToken }
            })
                .done(function (response) {
                    if (response.success) {
                        successDisplay.text(response.message || 'Novel updated successfully!').show();
                        // Update current image preview if a new one was successfully uploaded AND returned by API
                        if (response.updatedNovel && response.updatedNovel.coverImage) {
                            currentCoverImagePathHidden.val(response.updatedNovel.coverImage);
                            currentCoverImagePreview.attr('src', response.updatedNovel.coverImage).show();
                            newCoverImagePreview.hide().attr('src', '#');
                            coverImageFileInput.val(''); // Clear the file input
                        }
                        // No automatic redirect, let user see success or navigate away
                        // setTimeout(() => {
                        //     const returnUrl = $('input[name="returnUrl"]').val();
                        //     window.location.href = returnUrl || '/Admin/NovelManagement/Index';
                        // }, 1500);
                    } else {
                        displayErrors('editNovelErrorDisplay', response.errors || [{ description: response.message || 'Update failed.' }]);
                    }
                })
                .fail(function (jqXHR) {
                    if (jqXHR.responseJSON && jqXHR.responseJSON.errors) {
                        displayErrors('editNovelErrorDisplay', jqXHR.responseJSON);
                    } else if (jqXHR.responseJSON && jqXHR.responseJSON.title) {
                        displayGenericError('editNovelErrorDisplay', jqXHR.responseJSON.title);
                    } else {
                        displayGenericError('editNovelErrorDisplay', 'An unexpected error occurred.');
                    }
                })
                .always(function () {
                    editButton.prop('disabled', false).html('<i class="fas fa-save"></i> Save Changes');
                });
        });
    };

    // --- Delete Page ---
    window.initNovelDeletePage = function (novelId) {
        if (!novelId) {
            alert("Error: No Novel ID provided.");
            return;
        }

        const $titleDisplay = $("#novelTitleToDelete");
        const $coverDisplay = $("#novelCoverToDelete");
        const $errorDisplay = $("#deleteNovelErrorDisplay");
        const $deleteBtn = $("#deleteNovelButton");

        // 1. Fetch Novel Details for Confirmation Display
        $.ajax({
            url: `/api/admin/NovelManagementAPI/GetNovelForDelete/${novelId}`,
            type: 'GET',
            success: function (novel) {
                $titleDisplay.text(novel.title);
                if (novel.coverImage) {
                    $coverDisplay.attr("src", novel.coverImage);
                }
            },
            error: function (xhr) {
                console.error(xhr);
                $errorDisplay.text("Error loading novel details. It may have already been deleted.").show();
                $deleteBtn.prop("disabled", true);
            }
        });

        // 2. Handle Delete Form Submission
        $("#deleteNovelForm").on("submit", function (e) {
            e.preventDefault();

            // Confirmation (Extra safety)
            if (!confirm("Are you 100% sure? This cannot be undone.")) {
                return;
            }

            $deleteBtn.prop("disabled", true).html('<i class="fas fa-spinner fa-spin"></i> Deleting...');
            $errorDisplay.hide();

            // Get the return URL from the hidden input
            const returnUrl = $("input[name='returnUrl']").val();

            // Get Anti-Forgery Token
            const token = $('input[name="__RequestVerificationToken"]').val();

            $.ajax({
                url: `/api/admin/NovelManagementAPI/DeleteNovel/${novelId}`,
                type: 'DELETE',
                headers: {
                    "RequestVerificationToken": token
                },
                success: function (response) {
                    if (response.success) {
                        alert("Novel deleted successfully.");
                        window.location.href = returnUrl;
                    } else {
                        $errorDisplay.text(response.message || "Unknown error occurred.").show();
                        $deleteBtn.prop("disabled", false).html('<i class="fas fa-trash"></i> Delete Permanently');
                    }
                },
                error: function (xhr) {
                    let errorMsg = "Error deleting novel.";
                    if (xhr.responseJSON && xhr.responseJSON.error) {
                        errorMsg += " " + xhr.responseJSON.error;
                    } else if (xhr.responseJSON && xhr.responseJSON.message) {
                        errorMsg = xhr.responseJSON.message;
                    }

                    $errorDisplay.text(errorMsg).show();
                    $deleteBtn.prop("disabled", false).html('<i class="fas fa-trash"></i> Delete Permanently');
                }
            });
        });
    };
})(jQuery);