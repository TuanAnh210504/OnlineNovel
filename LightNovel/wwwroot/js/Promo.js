$(document).ready(function () {
    // Lấy các giá trị cấu hình từ window.promoPageConfig (sẽ được định nghĩa trong CSHTML)
    let currentPage = 1;
    let currentSearchString = window.promoPageConfig.initialSearchString || "";
    let currentSortOrder = window.promoPageConfig.initialSortOrder || "code_asc";
    const promoApiUrl = window.promoPageConfig.apiUrl;
    const editUrlTemplate = window.promoPageConfig.editUrlTemplate;
    const deleteUrlTemplate = window.promoPageConfig.deleteUrlTemplate;

    // Event delegation for pagination links
    $('#paginationContainer').on('click', 'a.page-link', function (e) {
        e.preventDefault();
        const $this = $(this);
        const $parentLi = $this.closest('.page-item');

        if ($parentLi.hasClass('disabled') || $parentLi.hasClass('active')) {
            return;
        }

        const page = $this.data('page');
        if (page !== undefined && page !== null) {
            const pageNumber = parseInt(page);
            // Check against totalPages from the last API response
            if (!isNaN(pageNumber) && pageNumber > 0 && pageNumber <= (window.lastPagedData?.totalPages || Infinity)) {
                currentPage = pageNumber;
                fetchPromoCodes();
            }
        }
    });
    function showAlert(message, type = 'success') {
        // Đảm bảo #alertPlaceholder tồn tại trong DOM của bạn
        const alertPlaceholder = $('#alertPlaceholder');
        if (!alertPlaceholder.length) {
            console.warn("#alertPlaceholder not found in DOM. Cannot show alert.");
            return;
        }
        const alertHtml = `
            <div class="alert alert-${type} alert-dismissible fade show" role="alert">
                ${message}
                <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
            </div>`; // Sử dụng btn-close của Bootstrap 5 nếu bạn dùng BS5, hoặc "close" và data-dismiss="alert" cho BS4
        alertPlaceholder.html(alertHtml);

        // Tự động đóng alert (dùng Bootstrap 5 API nếu có, hoặc jQuery)
        setTimeout(() => {
            alertPlaceholder.find('.alert').alert ? alertPlaceholder.find('.alert').alert('close') : alertPlaceholder.empty();
        }, 5000);
    }

    // Kiểm tra TempData (nay là biến JS)
    if (window.promoPageConfig.tempDataSuccessMessage) {
        showAlert(window.promoPageConfig.tempDataSuccessMessage, 'success');
    }

    function fetchPromoCodes() {
        $('#promoCodesTableBody').html('<tr><td colspan="8" class="text-center"><i class="fas fa-spinner fa-spin"></i> Loading data...</td></tr>');

        $.ajax({
            url: promoApiUrl,
            type: 'GET',
            data: {
                page: currentPage,
                searchString: currentSearchString,
                sortOrder: currentSortOrder
            },
            success: function (response) {
                if (response) { // Ensure response is not null/undefined
                    window.lastPagedData = response; // Store for pagination boundary check
                    renderTable(response.items);
                    renderPagination(response); // Pass the full pagedData object
                    updateSortIcons();
                } else {
                    // Handle cases where response might be unexpectedly empty
                    $('#promoCodesTableBody').html('<tr><td colspan="8" class="text-center">No data received.</td></tr>');
                    $('#paginationContainer').empty(); // Clear pagination if no data
                }
            },
            error: function (xhr, status, error) {
                console.error("Error fetching promo codes:", xhr.responseText);
                $('#promoCodesTableBody').html('<tr><td colspan="8" class="text-center text-danger">Error loading data. Please try again.</td></tr>');
                showAlert('Error loading data: ' + (xhr.responseJSON?.message || xhr.statusText || 'Unknown error'), 'danger');
                $('#paginationContainer').empty(); // Clear pagination on error
            }
        });
    }


    function renderTable(items) {
        const tableBody = $('#promoCodesTableBody');
        tableBody.empty();

        if (!items || items.length === 0) {
            tableBody.html('<tr><td colspan="8" class="text-center">No promo codes found.</td></tr>');
            return;
        }

        items.forEach(item => {
            let statusBadge = '';
            // Logic xác định statusBadge (giữ nguyên)
            if (item.isActive && new Date(item.expiryDate) > new Date() && (item.maxUses === 0 || item.currentUses < item.maxUses)) {
                statusBadge = '<span class="badge bg-success">Active</span>'; // Bootstrap 5 badge
            } else if (!item.isActive) {
                statusBadge = '<span class="badge bg-secondary">Disabled</span>';
            } else if (new Date(item.expiryDate) <= new Date()) {
                statusBadge = '<span class="badge bg-danger">Expired</span>';
            } else if (item.maxUses > 0 && item.currentUses >= item.maxUses) {
                statusBadge = '<span class="badge bg-warning text-dark">Depleted</span>'; // Thêm text-dark nếu bg-warning quá sáng
            } else {
                statusBadge = '<span class="badge bg-info">Unknown</span>';
            }


            let usageText = `${item.currentUses} / ${item.maxUses > 0 ? item.maxUses : 'Unlimited'}`;
            const expiryDateFormatted = new Date(item.expiryDate).toLocaleDateString('sv-SE');
            const createdAtFormatted = new Date(item.createdAt).toLocaleDateString('sv-SE');

            const editUrl = editUrlTemplate.replace('-PROMO_ID-', item.id);
            const deleteUrl = deleteUrlTemplate.replace('-PROMO_ID-', item.id);

            const row = `
                <tr>
                    <td>
                        <strong>${item.code}</strong>
                        ${item.description ? `<br/><small class="text-muted">${item.description}</small>` : ''}
                    </td>
                    <td>${item.coinsAmount}</td>
                    <td>${expiryDateFormatted}</td>
                    <td>${statusBadge}</td>
                    <td>${usageText}</td>
                    <td>${item.isActive ? '<span class="text-success">Yes</span>' : '<span class="text-danger">No</span>'}</td>
                    <td>
                        ${createdAtFormatted}
                        <br/>
                        <small class="text-muted">by ${item.createdBy?.userName ?? 'N/A'}</small>
                    </td>
                    <td>
                        <div class="btn-group btn-group-sm">
                            <a href="${editUrl}" class="btn btn-primary"><i class="fas fa-edit"></i></a>
                            <a href="${deleteUrl}" class="btn btn-danger"><i class="fas fa-trash"></i></a>
                        </div>
                    </td>
                </tr>`;
            tableBody.append(row);
        });
    }

    function renderPagination(pagedData) {
        const paginationContainer = $('#paginationContainer');
        paginationContainer.empty(); // Clear previous pagination

        if (!pagedData || !pagedData.totalPages || pagedData.totalPages <= 1) {
            // console.log("Pagination not needed or pagedData is invalid.");
            return;
        }

        let paginationHTML = ''; // Build the HTML string
        const currentPage = pagedData.currentPage;
        const totalPages = pagedData.totalPages;

        // Nút Previous
        let prevDisabled = currentPage === 1 ? "disabled" : "";
        paginationHTML += `
        <li class="page-item ${prevDisabled}">
            <a class="page-link" href="#" data-page="${currentPage - 1}" aria-label="Previous">
                <span aria-hidden="true">«</span>
            </a>
        </li>`;

        const maxVisiblePages = 5; // Number of page links to show around current page (e.g., 1 ... 3 4 5 ... 10)
        let startPage, endPage;

        if (totalPages <= maxVisiblePages) {
            // Show all pages if total pages is less than or equal to maxVisiblePages
            startPage = 1;
            endPage = totalPages;
        } else {
            // Calculate start and end pages with ellipses
            const halfVisible = Math.floor(maxVisiblePages / 2);
            if (currentPage <= halfVisible + 1) { // Near the beginning
                startPage = 1;
                endPage = maxVisiblePages;
            } else if (currentPage >= totalPages - halfVisible) { // Near the end
                startPage = totalPages - maxVisiblePages + 1;
                endPage = totalPages;
            } else { // In the middle
                startPage = currentPage - halfVisible;
                endPage = currentPage + halfVisible;
                // Adjust if maxVisiblePages is even for symmetry
                if (maxVisiblePages % 2 === 0) {
                    endPage = currentPage + halfVisible - 1;
                }
            }
        }

        // Ensure startPage and endPage are within bounds
        startPage = Math.max(1, startPage);
        endPage = Math.min(totalPages, endPage);


        // Always show first page and ellipsis if startPage is far from 1
        if (startPage > 1) {
            paginationHTML += '<li class="page-item"><a class="page-link" href="#" data-page="1">1</a></li>';
            if (startPage > 2) { // Add ellipsis if there's a gap larger than one page
                paginationHTML += '<li class="page-item disabled"><span class="page-link">...</span></li>';
            }
        }

        // Render page links for the calculated range
        for (let i = startPage; i <= endPage; i++) {
            let activeClass = i === currentPage ? "active" : "";
            paginationHTML += `
            <li class="page-item ${activeClass}">
                <a class="page-link" href="#" data-page="${i}">${i}</a>
            </li>`;
        }

        // Always show last page and ellipsis if endPage is far from totalPages
        if (endPage < totalPages) {
            if (endPage < totalPages - 1) { // Add ellipsis if there's a gap larger than one page
                paginationHTML += '<li class="page-item disabled"><span class="page-link">...</span></li>';
            }
            paginationHTML += `<li class="page-item"><a class="page-link" href="#" data-page="${totalPages}">${totalPages}</a></li>`;
        }

        // Nút Next
        let nextDisabled = currentPage === totalPages ? "disabled" : "";
        paginationHTML += `
        <li class="page-item ${nextDisabled}">
            <a class="page-link" href="#" data-page="${currentPage + 1}" aria-label="Next">
                <span aria-hidden="true">»</span>
            </a>
        </li>`;

        paginationContainer.html(paginationHTML); // Set the new HTML
    }

    function updateSortIcons() {
        // Logic updateSortIcons (giữ nguyên)
        $('.sort-link i').removeClass('fa-sort-alpha-down fa-sort-alpha-up fa-sort-numeric-down fa-sort-numeric-up').addClass('fa-sort');
        if (!currentSortOrder) return; // Tránh lỗi nếu currentSortOrder null/undefined

        const parts = currentSortOrder.split('_');
        if (parts.length < 2) return; // Đảm bảo có đủ phần tử

        const currentSortField = parts[0];
        const currentSortDirection = parts[1];

        $('.sort-link').each(function () {
            const linkSortDefault = $(this).data('sortdefault');
            if (!linkSortDefault) return;

            const linkSortOrderBase = linkSortDefault.split('_')[0];
            if (linkSortOrderBase === currentSortField) {
                let iconClass = 'fa-sort';
                if (currentSortField === 'code') { // alpha
                    iconClass = (currentSortDirection === 'asc') ? 'fa-sort-alpha-up' : 'fa-sort-alpha-down';
                } else { // numeric or boolean treated as numeric for sorting
                    iconClass = (currentSortDirection === 'asc' || currentSortDirection === 'false') ? 'fa-sort-numeric-up' : 'fa-sort-numeric-down';
                }
                $(this).find('i').removeClass('fa-sort').addClass(iconClass);
            }
        });
    }

    // Xử lý submit form tìm kiếm
    $('#searchForm').on('submit', function (e) {
        e.preventDefault();
        currentSearchString = $('#searchString').val();
        currentPage = 1; // Reset to first page on new search
        fetchPromoCodes();
    });

    // Xử lý click link sắp xếp
    $('.sort-link').on('click', function (e) {
        e.preventDefault();
        const defaultSort = $(this).data('sortdefault');
        const alternateSort = $(this).data('sortalternate');

        if (currentSortOrder === defaultSort) {
            currentSortOrder = alternateSort;
        } else {
            currentSortOrder = defaultSort;
        }
        currentPage = 1; // Reset to first page on new sort
        fetchPromoCodes();
    });

    // Load dữ liệu lần đầu
    fetchPromoCodes();
});