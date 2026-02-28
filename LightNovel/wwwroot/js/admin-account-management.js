(function ($) { // Use jQuery if available, otherwise vanilla JS
    'use strict';

    const csrfToken = $('meta[name="csrf-token"]').attr('content');
    console.log('CSRF Token being sent:', csrfToken);

    function getApiUrl(action, id = '') {
        return `/api/admin/AccountManagementAPI/${action}${id ? '/' + id : ''}`;
    }

    function displayErrors(errorContainerId, errorData) {
        const container = $(`#${errorContainerId}`);
        container.empty().hide();
        let errorsToShow = [];

        if (errorData) {
            if (Array.isArray(errorData)) {
                // This case handles when result.Errors from Identity (which is an array of IdentityError) is directly returned
                errorsToShow = errorData.map(err => err.description || err);
            } else if (errorData.errors) { // ASP.NET Core ModelState validation errors (from BadRequest(ModelState))
                for (const key in errorData.errors) {
                    if (errorData.errors.hasOwnProperty(key)) {
                        // errorData.errors[key] is an array of error messages for that key
                        errorData.errors[key].forEach(errMsg => errorsToShow.push(errMsg));
                    }
                }
            } else if (errorData.message) {
                errorsToShow.push(errorData.message);
            } else if (typeof errorData === 'string') {
                errorsToShow.push(errorData);
            } else { // Fallback for other unexpected structures
                // If the response is directly the object { "": ["msg1", "msg2"] }
                // This structure IS NOT DIRECTLY HANDLED by the above.
                // This often happens if you do return BadRequest(result.Errors) where result.Errors is List<IdentityError>
                // and it gets serialized directly.
                // However, your API currently does:
                // foreach (var error in result.Errors) { ModelState.AddModelError(string.Empty, error.Description); }
                // return BadRequest(ModelState);
                // This structure should be caught by errorData.errors, where the key is "".

                // Let's re-check the structure of jqXHR.responseJSON from the error
                // The network tab showed: { "": ["msg1", "msg2"] }. This means 'errors' key might not be present.
                // It's possible the default ASP.NET Core 400 response for identity errors (when not explicitly put into ModelState with keys)
                // serializes differently than a ModelState dictionary.

                // If errorData directly IS the errors object:
                let hasSpecificErrorKey = false;
                for (const key in errorData) {
                    if (key !== "type" && key !== "title" && key !== "status" && key !== "traceId") { // Standard problem details keys
                        if (errorData.hasOwnProperty(key) && Array.isArray(errorData[key])) {
                            hasSpecificErrorKey = true;
                            errorData[key].forEach(errMsg => errorsToShow.push(errMsg));
                        }
                    }
                }
                if (!hasSpecificErrorKey && errorsToShow.length === 0) {
                    errorsToShow.push('An unknown error occurred or error format not recognized.');
                }

            }
        } else {
            errorsToShow.push('An unknown error occurred.');
        }

        if (errorsToShow.length > 0) {
            const ul = $('<ul>');
            errorsToShow.forEach(errText => ul.append($('<li>').text(errText)));
            container.append(ul).show();
        }
    }

    function displayGenericError(containerId, message) {
        const container = $(`#${containerId}`);
        container.text(message).show();
    }

    function showLoading(indicatorId, show = true) {
        $(`#${indicatorId}`).toggle(show);
    }

    function buildPagination(containerId, currentPage, totalPages, callback, searchString = '') {
        const container = $(`#${containerId}`);
        container.empty();
        if (totalPages <= 1) return;

        let ul = $('<ul class="pagination">');

        // First & Previous
        ul.append(`<li class="page-item ${currentPage === 1 ? 'disabled' : ''}"><a class="page-link" href="#" data-page="1" data-search="${searchString}">First</a></li>`);
        ul.append(`<li class="page-item ${currentPage === 1 ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${currentPage - 1}" data-search="${searchString}">Previous</a></li>`);

        let startPage = Math.max(1, currentPage - 2);
        let endPage = Math.min(totalPages, startPage + 4);
        startPage = Math.max(1, endPage - 4);

        for (let i = startPage; i <= endPage; i++) {
            ul.append(`<li class="page-item ${i === currentPage ? 'active' : ''}"><a class="page-link" href="#" data-page="${i}" data-search="${searchString}">${i}</a></li>`);
        }

        // Next & Last
        ul.append(`<li class="page-item ${currentPage === totalPages ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${currentPage + 1}" data-search="${searchString}">Next</a></li>`);
        ul.append(`<li class="page-item ${currentPage === totalPages ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${totalPages}" data-search="${searchString}">Last</a></li>`);

        container.append(ul);

        container.find('a.page-link').on('click', function (e) {
            e.preventDefault();
            if ($(this).parent().hasClass('disabled')) return;
            const page = $(this).data('page');
            const search = $(this).data('search');
            console.log(`Pagination click - Target Page: ${page}, Target Search: '${search}'`);
            if (page) callback(page, search);
        });
    }

    // --- Index Page ---
    window.initUserIndexPage = function () {
        const tableBody = $('#usersTableBody');
        const searchForm = $('#searchForm');
        const searchInput = $('#searchString');
        const totalUsersSpan = $('#totalUsersCount');
        let currentPage = 1;
        const pageSize = 10;

        function loadUsers(page = 1, searchStr = '') {
            console.log(`Loading users - Page: ${page}, Search: '${searchStr}'`);
            showLoading('loadingIndicatorIndex', true);
            $('#errorDisplayIndex').hide();
            tableBody.empty();

            $.get(getApiUrl('GetUsers'), { page: page, pageSize: pageSize, searchString: searchStr })
                .done(function (data) {
                    totalUsersSpan.text(data.totalUsers || 0);
                    if (data.users && data.users.length) {
                        data.users.forEach(user => {
                            tableBody.append(`
                                <tr>
                                    <td>${user.displayName}</td><td>${user.email}</td><td>${user.roles}</td>
                                    <td>${user.currentCoins}</td><td>${user.lastActivity}</td><td>${user.registered}</td>
                                    <td>
                                        <div class="btn-group">
                                            <a href="/Admin/AccountManagement/Details/${user.id}" class="btn btn-info btn-sm"><i class="fas fa-info-circle"></i></a>
                                            <a href="/Admin/AccountManagement/Edit/${user.id}" class="btn btn-primary btn-sm"><i class="fas fa-edit"></i></a>
                                            <a href="/Admin/AccountManagement/AddCoins/${user.id}" class="btn btn-success btn-sm"><i class="fas fa-coins"></i></a>
                                            <a href="/Admin/AccountManagement/ActivityLog/${user.id}" class="btn btn-secondary btn-sm"><i class="fas fa-history"></i></a>
                                            <a href="/Admin/AccountManagement/Delete/${user.id}" class="btn btn-danger btn-sm"><i class="fas fa-trash"></i></a>
                                        </div>
                                    </td>
                                </tr>`);
                        });
                    } else {
                        tableBody.append('<tr><td colspan="7" class="text-center">No users found.</td></tr>');
                    }
                    buildPagination('paginationNavIndex', data.currentPage, data.totalPages, loadUsers, searchStr);
                    currentPage = data.currentPage;
                })
                .fail(function () { displayGenericError('errorDisplayIndex', 'Failed to load users.'); })
                .always(function () { showLoading('loadingIndicatorIndex', false); });
        }

        searchForm.on('submit', function (e) {
            e.preventDefault();
            loadUsers(1, searchInput.val());
        });

        loadUsers(currentPage, searchInput.val()); // Initial load
    };

    // --- Details Page ---
    window.initUserDetailsPage = function (userId) {
        const loadingIndicator = $('#loadingIndicatorDetails');
        const errorDisplay = $('#errorDisplayDetails');
        const userDetailsContainer = $('#userDetailsContainer');

        // jQuery objects for DOM elements (declared once)
        const profileImageContainer = $('#profileImageContainer');
        const profileInitialSpan = $('#profileInitial');
        const userDisplayNameHeaderSpan = $('#userDisplayNameHeader');
        const userDisplayNameSpan = $('#userDisplayName');
        const userEmailSpan = $('#userEmail');
        const userRolesSpan = $('#userRoles');
        const userRegisteredSpan = $('#userRegistered');
        const userLastActiveSpan = $('#userLastActive');
        const userAboutSpan = $('#userAbout');
        const userCurrentCoinsSpan = $('#userCurrentCoins');
        const userCoinsPurchasedSpan = $('#userCoinsPurchased');
        const userCoinsSpentSpan = $('#userCoinsSpent');
        const userMoneySpentSpan = $('#userMoneySpent');
        const userBookmarkCountSpan = $('#userBookmarkCount');
        const userTotalCommentsSpan = $('#userTotalComments');
        const userTotalCommentsCountSpan = $('#userTotalCommentsCount');
        const editUserBtn = $('#editUserBtn');
        const manageCoinsBtn = $('#manageCoinsBtn');
        const activityLogBtn = $('#activityLogBtn');
        const exportDataBtn = $('#exportDataBtn');
        const coinTransactionsBody = $('#coinTransactionsBody');
        const recentCommentsList = $('#recentCommentsList');
        const usedPromoCodesList = $('#usedPromoCodesList');

        // Current page trackers - these will be updated by loadUserDetails
        let currentTransactionsPage = 1;
        let currentCommentsPage = 1;
        let currentPromosPage = 1;
        const subSectionPageSize = 5;

        function populateStaticUserDetails(data) {
            userDisplayNameHeaderSpan.text(data.user.displayName);
            userDisplayNameSpan.text(data.user.displayName);
            userEmailSpan.text(data.user.email);
            userRolesSpan.text(data.roles);
            userRegisteredSpan.text(data.user.registered);
            userLastActiveSpan.text(data.user.lastActivity);
            userAboutSpan.text(data.user.about || 'N/A');

            if (data.user.profileImage) {
                profileImageContainer.html(`<img src="${data.user.profileImage}" alt="Profile" class="img-fluid rounded-circle mb-3" style="max-width: 150px;">`);
            } else {
                profileInitialSpan.text(data.user.displayName ? data.user.displayName.substring(0, 1).toUpperCase() : '?');
            }
            userCurrentCoinsSpan.text(data.currentCoins);
            userCoinsPurchasedSpan.text(data.coinsPurchased);
            userCoinsSpentSpan.text(data.coinsSpent);
            userMoneySpentSpan.text(`$${Number(data.moneySpent).toFixed(2)}`);
            userBookmarkCountSpan.text(data.bookmarkCount);
            userTotalCommentsSpan.text(data.totalCommentsCount);
            if (userTotalCommentsCountSpan.length) {
                userTotalCommentsCountSpan.text(data.totalCommentsCount);
            }

            editUserBtn.attr('href', `/Admin/AccountManagement/Edit/${data.user.id}`);
            manageCoinsBtn.attr('href', `/Admin/AccountManagement/AddCoins/${data.user.id}`);
            activityLogBtn.attr('href', `/Admin/AccountManagement/ActivityLog/${data.user.id}`);
            exportDataBtn.attr('href', `/Admin/AccountManagement/ExportUserData/${data.user.id}`);
        }

        function populateTransactionsSection(pageData) {
            coinTransactionsBody.empty();
            if (pageData.items && pageData.items.length) {
                pageData.items.forEach(t => {
                    const badgeClass = t.typeName === 'Purchase' ? 'badge-success' : t.typeName === 'Spend' ? 'badge-danger' : t.typeName === 'Bonus' ? 'badge-info' : t.typeName === 'Expiration' ? 'badge-warning' : 'badge-secondary';
                    coinTransactionsBody.append(`<tr><td>${t.date}</td><td><span class="badge ${badgeClass}">${t.typeName}</span></td><td>${t.amount}</td><td>${t.description}</td></tr>`);
                });
            } else { coinTransactionsBody.append('<tr><td colspan="4" class="text-center">No transactions.</td></tr>'); }

            buildPagination('paginationNavCoinTransactions', pageData.currentPage, pageData.totalPages, function (newPage) {
                // When transaction pagination is clicked, call loadUserDetails with the new transaction page
                // and the current pages for other sections.
                loadUserDetails(userId, currentCommentsPage, currentPromosPage, newPage);
            });
        }

        function populateCommentsSection(pageData) {
            recentCommentsList.empty();
            if (pageData.items && pageData.items.length) {
                pageData.items.forEach(c => {
                    const badge = c.source === 'Novel' ? '<span class="badge badge-primary">Novel</span>' : '<span class="badge badge-info">Chapter</span>';
                    recentCommentsList.append(`<li class="list-group-item"><div class="d-flex w-100 justify-content-between"><h6 class="mb-1">${badge} ${c.title}</h6><small>${c.formattedDate}</small></div><p class="mb-1">${c.content}</p></li>`);
                });
            } else { recentCommentsList.append('<li class="list-group-item">No comments.</li>'); }

            buildPagination('paginationNavComments', pageData.currentPage, pageData.totalPages, function (newPage) {
                loadUserDetails(userId, newPage, currentPromosPage, currentTransactionsPage);
            });
        }

        function populatePromosSection(pageData) {
            usedPromoCodesList.empty();
            if (pageData.items && pageData.items.length) {
                pageData.items.forEach(p => {
                    usedPromoCodesList.append(`<li class="list-group-item"><div class="d-flex w-100 justify-content-between"><h6 class="mb-1">${p.promoCode}</h6><small>${p.formattedDate}</small></div></li>`);
                });
            } else { usedPromoCodesList.append('<li class="list-group-item">No promo codes.</li>'); }

            buildPagination('paginationNavPromos', pageData.currentPage, pageData.totalPages, function (newPage) {
                loadUserDetails(userId, currentCommentsPage, newPage, currentTransactionsPage);
            });
        }

        // This is the main function to fetch all data for the details page
        // It accepts the page numbers for each paginated section
        function loadUserDetails(currentUserId, requestedCommentsPage, requestedPromosPage, requestedTransactionsPage) {
            showLoading('loadingIndicatorDetails', true);
            errorDisplay.hide();

            // Update the global current page trackers *before* the API call
            // so that if another pagination is clicked while this one is loading,
            // it uses the "intended" current pages.
            currentCommentsPage = requestedCommentsPage;
            currentPromosPage = requestedPromosPage;
            currentTransactionsPage = requestedTransactionsPage;

            console.log(`Loading User Details - UserID: ${currentUserId}, CommentsPg: ${currentCommentsPage}, PromosPg: ${currentPromosPage}, TransPg: ${currentTransactionsPage}`);

            $.get(getApiUrl('GetUserDetails', currentUserId), {
                commentsPage: currentCommentsPage,
                promosPage: currentPromosPage,
                transactionsPage: currentTransactionsPage,
                pageSize: subSectionPageSize
            })
                .done(function (data) {
                    populateStaticUserDetails(data); // User info, main stats, action buttons

                    // Populate sections with their respective paginated data
                    populateTransactionsSection(data.coinTransactionsPageData);
                    populateCommentsSection(data.commentsPageData);
                    populatePromosSection(data.usedPromoCodesPageData);

                    // Update current page trackers based on response (in case API adjusted them, e.g., page > totalPages)
                    currentCommentsPage = data.commentsPageData.currentPage;
                    currentPromosPage = data.usedPromoCodesPageData.currentPage;
                    currentTransactionsPage = data.coinTransactionsPageData.currentPage;

                    userDetailsContainer.show();
                })
                .fail(function () { displayGenericError('errorDisplayDetails', 'Failed to load user details.'); })
                .always(function () { showLoading('loadingIndicatorDetails', false); });
        }

        // Initial load: fetch page 1 for all paginated sections
        loadUserDetails(userId, 1, 1, 1);
    };


    // --- Create Page ---
    window.initUserCreatePage = function () {
        const form = $('#createUserForm');
        const roleSelect = $('#Role');

        $.get(getApiUrl('GetRoles')) // Load roles
            .done(roles => roles.forEach(role => roleSelect.append(new Option(role.name, role.name))))
            .fail(() => displayGenericError('createErrorDisplay', 'Failed to load roles.'));

        form.on('submit', function (e) {
            e.preventDefault();
            if (!form.valid()) return; // jQuery unobtrusive validation

            const formData = {
                Email: $('#Email').val(), Password: $('#Password').val(), DisplayName: $('#DisplayName').val(),
                About: $('#About').val(), Role: roleSelect.val(), InitialCoins: parseInt($('#InitialCoins').val()) || 0
            };
            $('#createButton').prop('disabled', true);

            $.ajax({
                url: getApiUrl('CreateUser'), type: 'POST', contentType: 'application/json',
                data: JSON.stringify(formData), headers: {
                    //'X-CSRF-TOKEN': csrfToken,
                    'RequestVerificationToken': csrfToken
                }
            })
                .done(function (result) { if (result.success) window.location.href = '/Admin/AccountManagement/Index'; })
                .fail(function (jqXHR) { displayErrors('createErrorDisplay', jqXHR.responseJSON || [{ description: 'An error occurred.' }]); })
                .always(function () { $('#createButton').prop('disabled', false); });
        });
    };

    // --- Edit Page ---
    window.initUserEditPage = function (userId) {
        const form = $('#editUserForm');
        const roleSelect = $('#Role');
        const previewImg = $('#previewImage');
        const existingProfileImagePathInput = $('#ExistingProfileImagePath');

        // Initial data load
        $.when(
            $.get(getApiUrl('GetRoles')),
            $.get(getApiUrl('GetEditUser', userId))
        ).done(function (rolesResponse, userResponse) {
            const roles = rolesResponse[0]; // Data is in the first element of the response array
            const user = userResponse[0];   // Data is in the first element

            roles.forEach(role => roleSelect.append(new Option(role.name, role.name)));

            $('#Id').val(user.id);
            $('#Email').val(user.email);
            $('#DisplayName').val(user.displayName);
            $('#About').val(user.about || ''); // Ensure empty string if null
            // Store existing image path and set preview
            existingProfileImagePathInput.val(user.profileImage || '');
            previewImg.attr('src', user.profileImage || '/images/default-user.png');

            roleSelect.val(user.role);
            $('#CurrentCoins').val(user.currentCoins);

        }).fail(function () {
            displayGenericError('editErrorDisplay', 'Failed to load initial user data or roles.');
        });


        form.on('submit', function (e) {
            e.preventDefault();
            $('#editErrorDisplay').hide().empty(); // Clear previous errors
            $('#editSuccessDisplay').hide().empty(); // Clear success message

            // Client-side validation (optional, but good for UX)
            // if (!form.valid()) { // Requires jQuery Validate & Unobtrusive
            //     displayGenericError('editErrorDisplay', 'Please correct the validation errors.');
            //     return;
            // }

            const formData = new FormData();
            formData.append('Id', $('#Id').val());
            formData.append('Email', $('#Email').val());
            formData.append('DisplayName', $('#DisplayName').val());
            formData.append('About', $('#About').val());
            formData.append('Role', roleSelect.val());
            formData.append('NewPassword', $('#NewPassword').val());
            formData.append('CurrentCoins', parseInt($('#CurrentCoins').val()) || 0);
            formData.append('ProfileImage', existingProfileImagePathInput.val()); // Send current path

            const imageFile = $('#NewProfileImageFile')[0].files[0];
            if (imageFile) {
                formData.append('NewProfileImageFile', imageFile);
            }

            $('#editButton').prop('disabled', true);

            $.ajax({
                url: getApiUrl('EditUser', userId),
                type: 'PUT',
                data: formData,
                processData: false, // Important for FormData
                contentType: false, // Important for FormData
                headers: {
                    'RequestVerificationToken': csrfToken
                }
            })
                .done(function (result) {
                    if (result.success) {
                        $('#editSuccessDisplay').text(result.message || 'Profile updated successfully!').show();
                        // Optionally, update the preview image if the server sends back the new path,
                        // or just inform the user and let them see it on next page load/refresh.
                        // For simplicity, we'll redirect.
                        setTimeout(() => {
                            window.location.href = '/Admin/AccountManagement/Details/' + userId; // Or Index
                        }, 1500);
                    } else {
                        // This 'else' might not be hit if API returns non-200 for logical failures
                        displayErrors('editErrorDisplay', result.errors || [{ description: result.message || 'Update failed.' }]);
                    }
                })
                .fail(function (jqXHR) {
                    let errors = [{ description: 'An unexpected error occurred.' }];
                    if (jqXHR.responseJSON) {
                        if (jqXHR.responseJSON.errors) { // Standard ModelState errors
                            errors = [];
                            for (const key in jqXHR.responseJSON.errors) {
                                jqXHR.responseJSON.errors[key].forEach(errMsg => errors.push(errMsg));
                            }
                        } else if (jqXHR.responseJSON.message) { // Custom single message
                            errors = [{ description: jqXHR.responseJSON.message }];
                        } else if (Array.isArray(jqXHR.responseJSON)) { // Direct array of IdentityError like objects
                            errors = jqXHR.responseJSON.map(err => err.description || err);
                        }
                    }
                    displayErrors('editErrorDisplay', errors);
                })
                .always(function () {
                    $('#editButton').prop('disabled', false);
                });
        });
    };

    // --- Delete Page ---
    window.initUserDeletePage = function (userId) {
        const form = $('#deleteUserForm');
        $.get(getApiUrl('GetUserForDelete', userId))
            .done(function (data) {
                $('#UserName').text(data.user.userName); $('#UserDisplayName').text(data.user.displayName);
                $('#UserEmail').text(data.user.email); $('#UserRoles').text(data.roles);
                $('#UserRegistered').text(data.user.registered); $('#UserLastActive').text(data.user.lastActivity);
                $('#BookmarkCount').text(data.bookmarkCount); $('#HistoryCount').text(data.historyCount);
                $('#TotalComments').text(data.totalComments); $('#CurrentCoins').text(data.currentCoins);
                $('#UserIdHidden').val(data.user.id);
            })
            .fail(() => displayGenericError('deleteErrorDisplay', 'Failed to load user data for deletion.'));

        form.on('submit', function (e) {
            e.preventDefault();
            $('#deleteButton').prop('disabled', true);
            $('#deleteErrorDisplay').hide().empty(); // Hide/clear previous errors

            $.ajax({
                url: getApiUrl('DeleteUser', userId),
                type: 'DELETE',
                headers: {
                    // 'X-CSRF-TOKEN': csrfToken, // Old header
                    'RequestVerificationToken': csrfToken // Standard header name for ASP.NET Core
                }
            })
                .done(function (result) {
                    if (result.success) {
                        window.location.href = '/Admin/AccountManagement/Index';
                    } else {
                        // This path might not be hit if server returns non-2xx for logical failure
                        displayErrors('deleteErrorDisplay', result.errors || [{ description: 'Failed to delete user.' }]);
                    }
                })
                .fail(function (jqXHR) {
                    // The response for a 400 due to AntiForgeryToken is generic,
                    // so jqXHR.responseJSON might not have a nice 'errors' structure.
                    let errorMsg = 'An error occurred while trying to delete the user.';
                    if (jqXHR.status === 400) {
                        errorMsg = 'Failed to delete user. The request may have been tampered with or the session expired. Please refresh and try again.';
                    } else if (jqXHR.responseJSON) {
                        // Try to parse if there are other errors (e.g., from Identity if DeleteAsync fails)
                        const tempErrors = [];
                        if (Array.isArray(jqXHR.responseJSON)) {
                            jqXHR.responseJSON.forEach(err => tempErrors.push(err.description || err));
                        } else if (jqXHR.responseJSON.title) { // For problem details
                            tempErrors.push(jqXHR.responseJSON.title);
                        }
                        if (tempErrors.length > 0) {
                            errorMsg = tempErrors.join(' ');
                        }
                    }
                    displayGenericError('deleteErrorDisplay', errorMsg);
                })
                .always(function () {
                    $('#deleteButton').prop('disabled', false);
                });
        });

        // Initial load of user data for the delete confirmation page
        $.get(getApiUrl('GetUserForDelete', userId))
            .done(function (data) {
                $('#UserName').text(data.user.userName); $('#UserDisplayName').text(data.user.displayName);
                $('#UserEmail').text(data.user.email); $('#UserRoles').text(data.roles);
                $('#UserRegistered').text(data.user.registered); $('#UserLastActive').text(data.user.lastActivity);
                $('#BookmarkCount').text(data.bookmarkCount); $('#HistoryCount').text(data.historyCount);
                $('#TotalComments').text(data.totalComments); $('#CurrentCoins').text(data.currentCoins);
                $('#UserIdHidden').val(data.user.id); // Ensure this hidden field is used or needed by the form
            })
            .fail(() => displayGenericError('deleteErrorDisplay', 'Failed to load user data for deletion.'));
    };

    // --- Add Coins Page ---
    window.initAddCoinsPage = function (userId) {
        const form = $('#addCoinsForm');
        const transactionTypeSelect = $('#transactionTypeSelect');

        $.get(getApiUrl('GetAddCoinsInfo', userId))
            .done(function (data) {
                $('#UserId').val(data.userId);
                $('#UserNameDisplay').text(data.userName);
                $('#UserDisplayNameDisplay').text(data.displayName);
                $('#CurrentCoinsDisplay').text(data.currentCoins);
                data.transactionTypes.forEach(type => transactionTypeSelect.append(new Option(type.name, type.value)));
                transactionTypeSelect.val(2); // Default to Bonus
                $('#coinsLabel').text('Coins to Add'); // Initial based on Bonus
            })
            .fail(() => displayGenericError('addCoinsErrorDisplay', 'Failed to load user coin info.'));

        transactionTypeSelect.on('change', function () {
            const typeVal = parseInt($(this).val());
            // Spend (1) or Expiration (3)
            $('#coinsLabel').text(typeVal === 1 || typeVal === 3 ? 'Coins to Remove' : 'Coins to Add');
        }).trigger('change');


        form.on('submit', function (e) {
            e.preventDefault();
            if (!form.valid()) return; // jQuery unobtrusive validation
            $('#addCoinsErrorDisplay').hide().empty(); // Clear previous errors

            const formData = {
                UserId: $('#UserId').val(),
                CoinsToAdd: parseInt($('#CoinsToAdd').val()),
                TransactionType: parseInt(transactionTypeSelect.val()),
                Description: $('#Description').val()
            };
            $('#saveCoinChangesBtn').prop('disabled', true);

            $.ajax({
                url: getApiUrl('UpdateCoins'), // Endpoint should be POST
                type: 'POST',
                contentType: 'application/json',
                data: JSON.stringify(formData),
                headers: {
                    'RequestVerificationToken': csrfToken // <<< ENSURE THIS IS THE HEADER NAME
                }
            })
                .done(function (result) {
                    if (result.success) {
                        window.location.href = `/Admin/AccountManagement/Details/${formData.UserId}`;
                    } else {
                        // Handle specific error messages if API returns them
                        displayGenericError('addCoinsErrorDisplay', result.message || 'Failed to update coins.');
                    }
                })
                .fail(function (jqXHR) {
                    const errorData = jqXHR.responseJSON;
                    let errorMsg = 'An error occurred.';
                    if (jqXHR.status === 400) {
                        // If it's still a generic 400, it implies anti-forgery or some other pre-modelstate issue
                        if (errorData && errorData.title) {
                            errorMsg = errorData.title + " Please ensure your session is active and refresh the page.";
                        } else {
                            errorMsg = 'Failed to update coins. The request may have been tampered with or the session expired. Please refresh and try again.';
                        }
                    } else if (errorData) { // For other types of errors that might have specific messages
                        if (errorData.message) {
                            errorMsg = errorData.message;
                        } else if (errorData.errors) {
                            const tempErrors = [];
                            for (const key in errorData.errors) {
                                if (errorData.errors.hasOwnProperty(key)) {
                                    errorData.errors[key].forEach(errMsg => tempErrors.push(errMsg));
                                }
                            }
                            if (tempErrors.length > 0) errorMsg = tempErrors.join(' ');
                        } else if (errorData.title) {
                            errorMsg = errorData.title;
                        }
                    }
                    displayGenericError('addCoinsErrorDisplay', errorMsg);
                })
                .always(function () {
                    $('#saveCoinChangesBtn').prop('disabled', false);
                });
        });

        // Initial load of user data for the add coins page
        $.get(getApiUrl('GetAddCoinsInfo', userId))
            .done(function (data) {
                $('#UserId').val(data.userId); // Ensure your hidden input for UserId is populated
                $('#UserNameDisplay').text(data.userName);
                $('#UserDisplayNameDisplay').text(data.displayName);
                $('#CurrentCoinsDisplay').text(data.currentCoins);
                transactionTypeSelect.empty(); // Clear existing options before adding new ones
                data.transactionTypes.forEach(type => transactionTypeSelect.append(new Option(type.name, type.value)));
                transactionTypeSelect.val(2); // Default to Bonus (assuming 2 is Bonus)
                $('#coinsLabel').text('Coins to Add'); // Initial based on Bonus
            })
            .fail(() => displayGenericError('addCoinsErrorDisplay', 'Failed to load user coin info.'));

        transactionTypeSelect.on('change', function () {
            const typeVal = parseInt($(this).val());
            // Spend (1) or Expiration (3)
            $('#coinsLabel').text(typeVal === 1 || typeVal === 3 ? 'Coins to Remove' : 'Coins to Add');
        }).trigger('change'); // Trigger change on load to set initial label
    };

    // --- User Stats Page ---
    window.initUserStatsPage = function () {
        const loadingIndicator = $('#loadingIndicatorStats');
        const errorDisplay = $('#errorDisplayStats');
        const statsContainer = $('#statsContainer');

        // For Recent Transactions
        const recentTransactionsTableBody = $('#recentTransactionsTableBody');
        const recentTransactionsPaginationNav = $('#paginationNavRecentTransactions');
        let currentRecentTransactionsPage = 1;
        const recentTransactionsPageSize = 10; // Match API default or make configurable

        function populateGeneralStats(statsData) {
            $('#TotalUsers').text(statsData.totalUsers);
            $('#NewUsersToday').text(statsData.newUsersToday);
            $('#ActiveUsersToday').text(statsData.activeUsersToday);
            $('#TotalCoinsInSystem').text(statsData.totalCoinsInSystem);
            $('#TotalCoinsPurchased').text(statsData.totalCoinsPurchased);
            $('#TotalCoinsSpentStats').text(statsData.totalCoinsSpent);
            $('#TotalCommentsStats').text(statsData.totalComments);
            $('#TotalBookmarksStats').text(statsData.totalBookmarks);
            $('#TotalReadingHistoryStats').text(statsData.totalReadingHistoryEntries);
            $('#TotalRevenue').text(`$${Number(statsData.totalRevenue).toFixed(2)}`);
            $('#RevenueFromPurchased').text(`From ${statsData.totalCoinsPurchased} Total Coins Purchased`);

            const spendersBody = $('#topSpendersTableBody').empty();
            if (statsData.topSpenders && statsData.topSpenders.length) {
                statsData.topSpenders.forEach(s => spendersBody.append(`<tr><td>${s.displayName} <small class="d-block text-muted">${s.userName}</small></td><td>${s.totalCoinsPurchased}</td><td>$${Number(s.moneySpent).toFixed(2)}</td><td><a href="/Admin/AccountManagement/Details/${s.userId}" class="btn btn-sm btn-primary"><i class="fas fa-user"></i> Details</a></td></tr>`));
            } else {
                spendersBody.append('<tr><td colspan="4" class="text-center">No spender data.</td></tr>');
            }
        }

        function populateRecentTransactions(pageData) {
            recentTransactionsTableBody.empty();
            if (pageData.items && pageData.items.length) {
                pageData.items.forEach(t => {
                    const badgeClass = t.typeName === 'Purchase' ? 'badge-success' : t.typeName === 'Spend' ? 'badge-danger' : t.typeName === 'Bonus' ? 'badge-info' : t.typeName === 'Expiration' ? 'badge-warning' : 'badge-secondary';
                    recentTransactionsTableBody.append(`<tr><td>${t.formattedDate}</td><td><span class="badge ${badgeClass}">${t.typeName}</span></td><td>${t.amount}</td><td>${t.description}</td></tr>`);
                });
            } else {
                recentTransactionsTableBody.append('<tr><td colspan="4" class="text-center">No recent transactions.</td></tr>');
            }
            buildPagination(
                'paginationNavRecentTransactions',
                pageData.currentPage,
                pageData.totalPages,
                loadUserStatsData // Pass the main loading function as callback
            );
            currentRecentTransactionsPage = pageData.currentPage;
        }

        function loadUserStatsData(rTransactionsPage = 1) { // Parameter for recent transactions page
            showLoading('loadingIndicatorStats', true);
            errorDisplay.hide();
            // statsContainer.hide(); // Hide only if you want to reload everything, or just update sections

            currentRecentTransactionsPage = rTransactionsPage; // Update current page for transactions

            $.get(getApiUrl('GetUserStats'), {
                recentTransactionsPage: currentRecentTransactionsPage,
                recentTransactionsPageSize: recentTransactionsPageSize
            })
                .done(function (response) {
                    if (response && response.stats && response.recentTransactionsPageData) {
                        populateGeneralStats(response.stats);
                        populateRecentTransactions(response.recentTransactionsPageData);
                        statsContainer.show();
                    } else {
                        displayGenericError('errorDisplayStats', 'Received invalid data structure from server.');
                    }
                })
                .fail(() => displayGenericError('errorDisplayStats', 'Failed to load user statistics.'))
                .always(() => showLoading('loadingIndicatorStats', false));
        }

        loadUserStatsData(currentRecentTransactionsPage); // Initial load
    };
    // --- Promo Code History Page ---
    window.initPromoCodeHistoryPage = function () {
        let currentPage = 1;
        const pageSize = 20; // Or from a dropdown
        const tableBody = $('#promoTableBody');

        function loadPromoHistory(page = 1) {
            showLoading('loadingIndicatorPromo', true);
            tableBody.empty();
            $.get(getApiUrl('GetPromoCodeHistory'), { page: page, pageSize: pageSize })
                .done(function (data) {
                    if (data.items && data.items.length) {
                        data.items.forEach(r => tableBody.append(`<tr><td>${r.promoCode}</td><td>${r.displayName} <small class="d-block text-muted">${r.userName}</small></td><td>${r.formattedRedeemedAt}</td><td><a href="/Admin/AccountManagement/Details/${r.userId}" class="btn btn-sm btn-primary"><i class="fas fa-user"></i> User Details</a></td></tr>`));
                        // If using DataTables, re-initialize. Otherwise, use custom pagination.
                        buildPagination('paginationNavPromo', data.currentPage, data.totalPages, loadPromoHistory);
                    } else {
                        tableBody.append('<tr><td colspan="4" class="text-center">No promo code redemptions found.</td></tr>');
                    }
                    $('#promoTable').show(); // Show table after data loaded if using custom rendering.
                })
                .fail(() => displayGenericError('errorDisplayPromo', 'Failed to load promo code history.'))
                .always(() => showLoading('loadingIndicatorPromo', false));
        }
        // If using DataTables with server-side processing, setup would be different.
        // This example assumes client-side rendering per page. For simple client-side DataTables:
        // loadPromoHistory(); // Call initial load. DataTable initialization would happen after first successful load.
        // Example for simple client-side datatable (call after table populated)
        // if(!$.fn.dataTable.isDataTable('#promoTable')){ $('#promoTable').DataTable({order: [[2, 'desc']] }); }
        // For server-side pagination with datatables, it's much more complex.
        // Using custom pagination for this example.
        loadPromoHistory();
    };

    // --- Purchase History Page ---
    window.initPurchaseHistoryPage = function () {
        let currentPage = 1;
        const pageSize = 20;
        const tableBody = $('#purchaseTableBody');

        function loadPurchaseHistory(page = 1) {
            showLoading('loadingIndicatorPurchase', true);
            tableBody.empty();
            $.get(getApiUrl('GetPurchaseHistory'), { page: page, pageSize: pageSize })
                .done(function (data) {
                    if (data.items && data.items.length) {
                        data.items.forEach(p => tableBody.append(`<tr><td>${p.formattedPurchaseDate}</td><td>${p.displayName} <small class="d-block text-muted">${p.userName}</small></td><td>${p.coinsAmount}</td><td>$${Number(p.moneyAmount).toFixed(2)}</td><td><a href="/Admin/AccountManagement/Details/${p.userId}" class="btn btn-sm btn-primary"><i class="fas fa-user"></i> User Details</a></td></tr>`));
                        buildPagination('paginationNavPurchase', data.currentPage, data.totalPages, loadPurchaseHistory);
                    } else {
                        tableBody.append('<tr><td colspan="5" class="text-center">No purchases found.</td></tr>');
                    }
                    $('#purchaseTable').show();
                })
                .fail(() => displayGenericError('errorDisplayPurchase', 'Failed to load purchase history.'))
                .always(() => showLoading('loadingIndicatorPurchase', false));
        }
        loadPurchaseHistory();
    };

    // --- Bulk Coins Page ---
    window.initBulkCoinsPage = function () {
        const form = $('#bulkCoinsForm');
        const userSelect = $('#userSelect');
        const transactionTypeSelect = $('#transactionTypeSelectBulk');

        userSelect.select2({
            placeholder: 'Search for users...', minimumInputLength: 2, multiple: true,
            ajax: {
                url: getApiUrl('SearchUsersForSelect'), dataType: 'json', delay: 250,
                data: params => ({ query: params.term }),
                processResults: data => ({ results: data })
            }
        });

        userSelect.on('change', function () {
            $('#selectedUserIds').val($(this).val().join(','));
        });

        transactionTypeSelect.on('change', function () {
            const typeVal = parseInt($(this).val());
            $('#coinsLabelBulk').text(typeVal === 1 || typeVal === 3 ? 'Coins to Remove' : 'Coins to Add');
        }).trigger('change');


        form.on('submit', function (e) {
            e.preventDefault();
            // Client-side validation (ensure form.valid() exists if you are using jQuery unobtrusive validation)
            // if ($.fn.valid && !form.valid()) return; // Check if .valid() exists before calling
            if (typeof form.valid === "function" && !form.valid()) return;


            $('#bulkCoinsSuccessMessage').hide();
            $('#bulkCoinsFailedUsers').hide().empty();
            $('#bulkCoinsErrorDisplay').hide().empty(); // Also clear general error display

            const formData = {
                UserIds: $('#selectedUserIds').val(),
                CoinsAmount: parseInt($('#CoinsAmountBulk').val()), // Ensure ID CoinsAmountBulk matches HTML
                TransactionType: parseInt(transactionTypeSelect.val()),
                Description: $('#DescriptionBulk').val() // Ensure ID DescriptionBulk matches HTML
            };
            $('#processBulkCoinsBtn').prop('disabled', true);

            $.ajax({
                url: getApiUrl('ProcessBulkCoins'),
                type: 'POST',
                contentType: 'application/json',
                data: JSON.stringify(formData),
                headers: {
                    'RequestVerificationToken': csrfToken // <<< CORRECT HEADER NAME
                }
            })
                .done(function (result) {
                    if (result.successCount > 0) {
                        $('#bulkCoinsSuccessMessage').text(`Successfully processed ${result.successCount} users.`).show();
                    }
                    if (result.failedOperations && result.failedOperations.length > 0) {
                        const failures = result.failedOperations.join('<br>');
                        $('#bulkCoinsFailedUsers').html(`<h5>Some operations failed:</h5><div>${failures}</div>`).show();
                    }
                    userSelect.val(null).trigger('change'); // Clear select2
                    // form.trigger('reset'); // Resetting might clear messages too soon, or clear selected values.
                    // Consider selectively clearing input fields if needed, or let them persist.
                    $('#CoinsAmountBulk').val(''); // Example of clearing specific fields
                    $('#DescriptionBulk').val(form.find('#DescriptionBulk').prop('defaultValue') || 'Bulk operation');

                })
                .fail(function (jqXHR) {
                    let errorMsg = 'An error occurred during bulk operation.';
                    if (jqXHR.status === 400) {
                        if (jqXHR.responseJSON && jqXHR.responseJSON.title && jqXHR.responseJSON.title === "One or more validation errors occurred.") {
                            // Handle ModelState errors if API sends them
                            const tempErrors = [];
                            for (const key in jqXHR.responseJSON.errors) {
                                jqXHR.responseJSON.errors[key].forEach(errMsg => tempErrors.push(errMsg));
                            }
                            if (tempErrors.length > 0) errorMsg = tempErrors.join(' ');
                            displayErrors('bulkCoinsErrorDisplay', tempErrors); // Use displayErrors for list
                            return; // Avoid generic message if specific errors shown
                        } else if (jqXHR.responseJSON && jqXHR.responseJSON.title) { // Generic problem details
                            errorMsg = jqXHR.responseJSON.title + " Please ensure your session is active and refresh the page.";
                        } else {
                            errorMsg = 'Bulk operation failed. The request may have been tampered with or the session expired. Please refresh and try again.';
                        }
                    } else if (jqXHR.responseJSON && jqXHR.responseJSON.message) {
                        errorMsg = jqXHR.responseJSON.message;
                    }
                    displayGenericError('bulkCoinsErrorDisplay', errorMsg);
                })
                .always(function () {
                    $('#processBulkCoinsBtn').prop('disabled', false);
                });
        });
    };


    // --- Activity Log Page ---
    window.initActivityLogPage = function (userId) {
        const tableBody = $('#activityLogTableBody');
        const pageUserDisplayName = $('#pageUserDisplayName');
        const breadcrumbUserLink = $('#breadcrumbUserLink');
        let currentPage = 1;
        const pageSize = 10;

        function loadActivityLog(page = 1) {
            showLoading('loadingIndicatorActivity', true);
            tableBody.empty();
            $.get(getApiUrl('GetUserActivityLog', userId), { page: page, pageSize: pageSize })
                .done(function (data) {
                    pageUserDisplayName.text(data.user.displayName);
                    breadcrumbUserLink.attr('href', `/Admin/AccountManagement/Details/${data.user.id}`).text(data.user.displayName + ' Details');

                    if (data.log && data.log.length) {
                        data.log.forEach(entry => tableBody.append(`<tr><td>${entry.date}</td><td>${entry.novelTitle}</td><td>${entry.chapterTitle}</td></tr>`));
                        buildPagination('paginationNavActivity', data.currentPage, data.totalPages, loadActivityLog);
                    } else {
                        tableBody.append('<tr><td colspan="3" class="text-center">No activity found.</td></tr>');
                    }
                })
                .fail(() => displayGenericError('errorDisplayActivity', 'Failed to load activity log.'))
                .always(() => showLoading('loadingIndicatorActivity', false));
        }
        loadActivityLog();
    };

})(jQuery);