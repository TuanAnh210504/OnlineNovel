// Global variables
let currentPage = 1;
let currentSearchTerm = "";
let totalPages = 1;
let pageSize = 15; // Match API's constant PageSize for consistency

// Load genres when the page is ready
$(document).ready(function () {
    loadGenres(1, ""); // Load initial data

    // Setup search form submission
    $("#searchForm").on("submit", function (e) {
        e.preventDefault();
        searchGenres();
    });

    // Setup Enter key for search
    $("#searchInput").on("keypress", function (e) {
        if (e.which === 13) { // 13 is Enter key
            e.preventDefault();
            searchGenres();
        }
    });

    // Handler for "Create New Genre" button opening the modal
    $("#addGenreBtn").on("click", function () {
        clearModal(); // Ensure modal is reset for adding
        // The data-bs-toggle and data-bs-target attributes will handle showing the modal
    });

    // Handler for modal's save button
    $("#saveGenreBtn").on("click", function () {
        saveGenre();
    });

    // Handler for delete confirmation button
    $("#confirmDeleteBtn").on("click", function () {
        confirmDelete();
    });

    // Clear search button
    $("#clearBtn").on("click", function () {
        clearSearch();
    });
});

// Search genres function
function searchGenres() {
    currentSearchTerm = $("#searchInput").val().trim();
    currentPage = 1; // Reset to first page for new search
    loadGenres(currentPage, currentSearchTerm);

    if (currentSearchTerm) {
        $("#clearBtn").show();
    } else {
        $("#clearBtn").hide();
    }
}

// Clear search function
function clearSearch() {
    $("#searchInput").val("");
    currentSearchTerm = "";
    currentPage = 1;
    $("#clearBtn").hide();
    loadGenres(currentPage, currentSearchTerm);
}

// Load genres from API
function loadGenres(page, searchTerm) {
    showLoading(true);

    const params = new URLSearchParams({
        page: page
    });

    if (searchTerm) {
        params.append('searchTerm', searchTerm);
    }

    $.ajax({
        url: `/api/Admin/GenreApi/genres?${params.toString()}`,
        type: "GET",
        success: function (response) {
            updateGenreTable(response.items || []);
            // Update global variables from response BEFORE updating pagination
            currentPage = response.currentPage;
            totalPages = response.totalPages;
            pageSize = response.pageSize;

            updatePagination(response.currentPage, response.totalPages, response.totalItems);
            $("#totalGenresCount").text(response.totalItems);
        },
        error: function (xhr, status, error) {
            console.error("AJAX Error loading genres:", error, xhr.responseText);
            updateGenreTable([]);
            updatePagination(1, 1, 0); // Reset pagination info
            $("#totalGenresCount").text(0);
            $("#pageInfo").text(""); // Clear page info
            alert("Error loading genres. Please check console for details.");
        },
        complete: function () {
            showLoading(false);
        }
    });
}

// Show/hide loading spinner
function showLoading(show) {
    if (show) {
        $("#loadingSpinner").show();
        $("#genreTableBody").hide();
    } else {
        $("#loadingSpinner").hide();
        $("#genreTableBody").show();
    }
}

// Update the genre table with data
function updateGenreTable(genres) {
    const tbody = $("#genreTableBody");
    tbody.empty();

    if (!genres || genres.length === 0) {
        tbody.append(`<tr><td colspan="2" class="text-center">No genres found</td></tr>`);
        return;
    }

    genres.forEach(genre => {
        tbody.append(`
            <tr>
                <td class="text-white">${escapeHtml(genre.name)}</td>
                <td>
                    <button class="btn btn-sm btn-warning me-1" onclick="editGenre(${genre.id}, '${escapeHtml(genre.name)}')">Edit</button>
                    <button class="btn btn-sm btn-danger" onclick="deleteGenre(${genre.id}, '${escapeHtml(genre.name)}')">Delete</button>
                </td>
            </tr>
        `);
    });
}

// Update pagination controls
function updatePagination(currentPageNum, totalPagesNum, totalItems) {
    $("#pageInfo").text(`Page ${currentPageNum} of ${totalPagesNum} (Total: ${totalItems} genres)`);

    const paginationUl = $("#pagination"); // Target the <ul> directly
    paginationUl.empty(); // Clear existing pagination items

    if (totalPagesNum <= 1) {
        $("#paginationContainer").hide(); // Hide the whole container
        return;
    }
    $("#paginationContainer").show(); // Show if needed

    // Previous button
    paginationUl.append(`
        <li class="page-item ${currentPageNum <= 1 ? 'disabled' : ''}">
            <a class="page-link bg-dark text-light border-secondary" href="javascript:void(0)" 
               onclick="${currentPageNum > 1 ? `loadGenres(${currentPageNum - 1}, '${currentSearchTerm}')` : ''}">«</a>
        </li>
    `);

    // Page number buttons (dynamic generation)
    const MAX_PAGES_TO_SHOW = 5; // Max number of page links (e.g., 1 ... 3 4 5 ... 10)
    let startPage, endPage;

    if (totalPagesNum <= MAX_PAGES_TO_SHOW) {
        // Less than or equal to max, show all pages
        startPage = 1;
        endPage = totalPagesNum;
    } else {
        // More than max, calculate start and end pages with ellipsis
        const maxPagesBeforeCurrentPage = Math.floor(MAX_PAGES_TO_SHOW / 2);
        const maxPagesAfterCurrentPage = Math.ceil(MAX_PAGES_TO_SHOW / 2) - 1;

        if (currentPageNum <= maxPagesBeforeCurrentPage) {
            // Near the start
            startPage = 1;
            endPage = MAX_PAGES_TO_SHOW;
        } else if (currentPageNum + maxPagesAfterCurrentPage >= totalPagesNum) {
            // Near the end
            startPage = totalPagesNum - MAX_PAGES_TO_SHOW + 1;
            endPage = totalPagesNum;
        } else {
            // In the middle
            startPage = currentPageNum - maxPagesBeforeCurrentPage;
            endPage = currentPageNum + maxPagesAfterCurrentPage;
        }
    }

    // "Go to First Page" and "..." if needed
    if (startPage > 1) {
        paginationUl.append(`<li class="page-item"><a class="page-link bg-dark text-light border-secondary" href="javascript:void(0)" onclick="loadGenres(1, '${currentSearchTerm}')">1</a></li>`);
        if (startPage > 2) {
            paginationUl.append(`<li class="page-item disabled"><span class="page-link bg-dark text-light border-secondary">...</span></li>`);
        }
    }

    // Page number links
    for (let i = startPage; i <= endPage; i++) {
        const activeClass = i === currentPageNum ? 'active' : '';
        paginationUl.append(`
            <li class="page-item ${activeClass}">
                <a class="page-link bg-dark text-light border-secondary" href="javascript:void(0)" onclick="loadGenres(${i}, '${currentSearchTerm}')">${i}</a>
            </li>
        `);
    }

    // "..." and "Go to Last Page" if needed
    if (endPage < totalPagesNum) {
        if (endPage < totalPagesNum - 1) {
            paginationUl.append(`<li class="page-item disabled"><span class="page-link bg-dark text-light border-secondary">...</span></li>`);
        }
        paginationUl.append(`<li class="page-item"><a class="page-link bg-dark text-light border-secondary" href="javascript:void(0)" onclick="loadGenres(${totalPagesNum}, '${currentSearchTerm}')">${totalPagesNum}</a></li>`);
    }

    // "Go to Page" prompt button (optional, if you want this specific UI)
    if (totalPagesNum > 1) { // Only show if there's more than one page
        paginationUl.append(`
            <li class="page-item ms-2"> <!-- Added margin for separation -->
                <a class="page-link bg-dark text-light border-secondary"
                   href="javascript:void(0)" onclick="goToPagePrompt()">Go to Page</a>
            </li>
        `);
    }


    // Next button
    paginationUl.append(`
        <li class="page-item ${currentPageNum >= totalPagesNum ? 'disabled' : ''}">
            <a class="page-link bg-dark text-light border-secondary" href="javascript:void(0)" 
               onclick="${currentPageNum < totalPagesNum ? `loadGenres(${currentPageNum + 1}, '${currentSearchTerm}')` : ''}">»</a>
        </li>
    `);
}

// Function for "Go to Page" prompt
function goToPagePrompt() {
    const pageNum = prompt(`Enter page number (1-${totalPages}):`, currentPage);
    if (pageNum !== null && !isNaN(pageNum)) {
        const page = parseInt(pageNum);
        if (page >= 1 && page <= totalPages && page !== currentPage) {
            loadGenres(page, currentSearchTerm); // Directly call loadGenres
        } else if (page === currentPage) {
            // Do nothing or give a small feedback
        } else {
            alert(`Invalid page number. Please enter a number between 1 and ${totalPages}.`);
        }
    }
}


// Clear modal for adding new genre
function clearModal() {
    $("#genreId").val("");
    $("#genreName").val("");
    $("#modalTitle").text("Add Genre");
    $("#nameError").text("").hide();
}

// Set up modal for editing
function editGenre(id, name) {
    $("#genreId").val(id);
    $("#genreName").val(name);
    $("#modalTitle").text("Edit Genre");
    $("#nameError").text("").hide();
    $("#genreModal").modal("show");
}

// Set up delete confirmation modal
function deleteGenre(id, name) {
    $("#deleteGenreId").val(id);
    $("#genreToDelete").text(name);
    $("#deleteModal").modal("show");
}

// Confirm delete action
function confirmDelete() {
    const id = $("#deleteGenreId").val();
    const token = $('input[name="__RequestVerificationToken"]').val(); // Get token if using AntiForgery

    $.ajax({
        url: `/api/Admin/GenreApi/delete/${id}`,
        type: "DELETE",
        headers: {
            // "RequestVerificationToken": token // Uncomment if your API needs it
        },
        success: function (response) {
            if (response.success) {
                $("#deleteModal").modal("hide");
                showSuccessMessage("Genre deleted successfully!");
                // Recalculate total items locally for page adjustment
                const currentTotalItems = parseInt($("#totalGenresCount").text()) - 1;
                const newTotalPages = Math.ceil(currentTotalItems / pageSize);

                // If current page is now beyond the new total pages, adjust
                if (currentPage > newTotalPages && newTotalPages > 0) {
                    currentPage = newTotalPages; // Global currentPage is adjusted
                }
                // Reload, global currentPage will be used if not passed explicitly or if it's the same
                loadGenres(currentPage, currentSearchTerm);
            } else {
                alert(response.message || "Error deleting genre. API reported failure.");
            }
        },
        error: function (xhr, status, error) {
            console.error("Delete Error:", error, xhr.responseText);
            let errorMsg = "An error occurred while deleting the genre.";
            if (xhr.responseJSON && xhr.responseJSON.message) {
                errorMsg = xhr.responseJSON.message;
            }
            alert(errorMsg);
        }
    });
}

// Save genre (handles both create and edit)
function saveGenre() {
    const id = $("#genreId").val();
    const name = $("#genreName").val().trim();
    const token = $('input[name="__RequestVerificationToken"]').val(); // Get token

    $("#nameError").text("").hide();

    if (!name) {
        $("#nameError").text("Genre name is required.").show();
        return;
    }

    const genre = {
        id: id ? parseInt(id) : 0,
        name: name
    };
    const isEdit = id !== "" && id !== "0";

    $.ajax({
        url: isEdit ? `/api/Admin/GenreApi/edit` : `/api/Admin/GenreApi/create`,
        type: isEdit ? "PUT" : "POST",
        contentType: "application/json",
        data: JSON.stringify(genre),
        headers: {
            // "RequestVerificationToken": token // Uncomment if your API needs it
        },
        success: function (response) {
            if (response.success) {
                $("#genreModal").modal("hide");
                showSuccessMessage(response.message || (isEdit ? "Genre updated successfully!" : "Genre created successfully!"));

                let pageToLoad = currentPage;
                if (!isEdit) { // If creating a new genre
                    // Option 1: Go to the last page where the new item might be
                    // This requires knowing the new totalPages. The API response doesn't give us
                    // the new total pages directly after a create. We'd have to make another call
                    // or assume. Simplest is often to go to page 1 or refresh current.
                    // For now, let's go to page 1 if not searching.
                    if (!currentSearchTerm) {
                        pageToLoad = 1; // Or try to calculate last page if `response.genre.id` and totalItems were available.
                    } else {
                        // If searching, new item might appear on current page or a new last page of search results
                        // Reloading current search is usually fine.
                        pageToLoad = 1; // Reset to page 1 of search results.
                    }
                }
                loadGenres(pageToLoad, currentSearchTerm);
            } else {
                $("#nameError").text(response.message || "Error saving genre. Please try again.").show();
            }
        },
        error: function (xhr, status, error) {
            console.error("Save Error:", error, xhr.responseText);
            if (xhr.responseJSON && xhr.responseJSON.message) {
                $("#nameError").text(xhr.responseJSON.message).show();
            } else if (xhr.responseJSON && xhr.responseJSON.errors && xhr.responseJSON.errors.Name) {
                $("#nameError").text(xhr.responseJSON.errors.Name[0]).show();
            } else {
                $("#nameError").text("An unexpected error occurred while saving the genre.").show();
            }
        }
    });
}

// Utility functions
function escapeHtml(text) {
    if (text === null || text === undefined) return "";
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showSuccessMessage(message) {
    alert(message); // Replace with a proper toast notification
}

// REMOVED: These functions are not needed as updatePagination handles it.
// function renderPagination() { ... }
// function changePage(page) { ... }
// function goToPagePrompt(event) { ... } // Re-added simplified version above, linked to updatePagination